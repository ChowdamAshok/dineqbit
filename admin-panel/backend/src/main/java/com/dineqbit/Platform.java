package com.dineqbit;

import jakarta.annotation.PostConstruct;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.server.ResponseStatusException;

/**
 * Shared platform state: maintenance mode, request metrics, login lockout and
 * the audit trail.
 */
@Component
public class Platform {
  static final Logger log = LoggerFactory.getLogger(Platform.class);
  final SettingRepo settings;
  final AuditRepo audits;
  @Value("${app.cors-origins:*}")
  String corsRaw;
  @Value("${app.env:development}")
  String env;
  public volatile boolean maintenance;
  public volatile String maintenanceMessage = "";
  public volatile String maintenanceSince = "";

  public Platform(SettingRepo s, AuditRepo a) {
    settings = s;
    audits = a;
  }

  @PostConstruct
  void load() {
    try {
      M.Setting on = settings.findById("maintenance").orElse(null),
          msg = settings.findById("maintenance_msg").orElse(null),
          since = settings.findById("maintenance_since").orElse(null);
      maintenance = on != null && "true".equals(on.val);
      maintenanceMessage = msg == null || msg.val == null ? "" : msg.val;
      maintenanceSince = since == null || since.val == null ? "" : since.val;
    } catch (Exception e) {
      log.warn("Could not read maintenance state yet: {}", e.getMessage());
    }
    try {
      com.fasterxml.jackson.databind.ObjectMapper om = new com.fasterxml.jackson.databind.ObjectMapper();
      List<Plans.Plan> l = new ArrayList<>();
      boolean any = false;
      for (Plans.Plan def : Plans.DEFAULTS) {
        M.Setting s = settings.findById("plan_" + def.id()).orElse(null);
        if (s != null && s.val != null) {
          l.add(om.readValue(s.val, Plans.Plan.class));
          any = true;
        } else
          l.add(def);
      }
      if (any) {
        Plans.update(Plans.clean(l));
        log.info("Plans loaded from the Super Admin settings");
      }
    } catch (Exception e) {
      log.warn("Could not load edited plans, using the defaults: {}", e.getMessage());
    }
    if (prod() && origins().isEmpty())
      log.error(
          "APP_ENV=production but CORS_ORIGINS is empty: browsers on other sites will be refused. Set CORS_ORIGINS to your panel URLs.");
    if (prod() && corsRaw.trim().equals("*"))
      log.warn("CORS_ORIGINS is '*' in production - restrict it to your real panel and customer URLs.");
  }

  public boolean prod() {
    return "production".equalsIgnoreCase(env);
  }

  public List<String> origins() {
    String raw = corsRaw == null ? "" : corsRaw.trim();
    if (raw.isEmpty())
      return List.of();
    List<String> l = new ArrayList<>();
    for (String s : raw.split("\\s*,\\s*"))
      if (!s.isBlank())
        l.add(s.trim());
    return l;
  }

  public boolean originAllowed(String origin) {
    if (origin == null)
      return false;
    List<String> o = origins();
    if (o.contains("*"))
      return true;
    for (String p : o) {
      if (p.equals(origin))
        return true;
      if (p.contains("*")) {
        String rx = "\\Q" + p.replace("*", "\\E[^/]*\\Q") + "\\E";
        if (origin.matches(rx))
          return true;
      }
    }
    return false;
  }

  public void setMaintenance(boolean on, String message) {
    maintenance = on;
    maintenanceMessage = message == null ? "" : message;
    maintenanceSince = on ? Instant.now().toString() : "";
    save("maintenance", String.valueOf(on));
    save("maintenance_msg", maintenanceMessage);
    save("maintenance_since", maintenanceSince);
  }

  void save(String k, String v) {
    M.Setting s = new M.Setting();
    s.id = k;
    s.val = v;
    settings.save(s);
  }

  // ---------- request metrics (kept in memory; the last 1000 requests)
  // ----------
  public static class Stat {
    public long n, ms, max, err;
  }

  final long[] ring = new long[1000];
  int ringN = 0;
  long total = 0, e5 = 0, e4 = 0, slow = 0;
  final ConcurrentHashMap<String, Stat> stats = new ConcurrentHashMap<>();

  public synchronized void record(String method, String path, int status, long ms) {
    ring[ringN++ % ring.length] = ms;
    total++;
    if (status >= 500)
      e5++;
    else if (status >= 400)
      e4++;
    if (ms > 1000)
      slow++;
    if (!path.startsWith("/api/") || path.equals("/api/stream"))
      return;
    String key = method + " " + path.replaceAll("/\\d+", "/{id}").replaceAll("/rooms/[A-Za-z0-9]{4}", "/rooms/{code}");
    if (stats.size() > 300 && !stats.containsKey(key))
      return;
    Stat s = stats.computeIfAbsent(key, k -> new Stat());
    s.n++;
    s.ms += ms;
    s.max = Math.max(s.max, ms);
    if (status >= 500)
      s.err++;
  }

  public synchronized Map<String, Object> latency() {
    int n = (int) Math.min(total, ring.length);
    long[] a = Arrays.copyOf(ring, n);
    Arrays.sort(a);
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("requests", total);
    m.put("serverErrors", e5);
    m.put("clientErrors", e4);
    m.put("slowOver1s", slow);
    m.put("avgMs", n == 0 ? 0 : Math.round(Arrays.stream(a).average().orElse(0)));
    m.put("p95Ms", n == 0 ? 0 : a[(int) Math.min(n - 1, Math.floor(n * 0.95))]);
    m.put("p99Ms", n == 0 ? 0 : a[(int) Math.min(n - 1, Math.floor(n * 0.99))]);
    List<Map<String, Object>> top = new ArrayList<>();
    stats.entrySet().stream().sorted((x, y) -> Long.compare(y.getValue().ms / Math.max(1, y.getValue().n),
        x.getValue().ms / Math.max(1, x.getValue().n))).limit(8).forEach(e -> {
          Map<String, Object> r = new LinkedHashMap<>();
          r.put("endpoint", e.getKey());
          r.put("calls", e.getValue().n);
          r.put("avgMs", e.getValue().ms / Math.max(1, e.getValue().n));
          r.put("maxMs", e.getValue().max);
          r.put("errors", e.getValue().err);
          top.add(r);
        });
    m.put("slowest", top);
    return m;
  }

  // ---------- login lockout: 5 wrong passwords in 15 minutes locks that email +
  // device for 15 minutes ----------
  final ConcurrentHashMap<String, long[]> fails = new ConcurrentHashMap<>();

  public String ip() {
    HttpServletRequest q = req();
    return q == null ? "-" : q.getRemoteAddr();
  }

  HttpServletRequest req() {
    try {
      return ((ServletRequestAttributes) RequestContextHolder.currentRequestAttributes()).getRequest();
    } catch (Exception e) {
      return null;
    }
  }

  public String lockKey(String email) {
    return (email == null ? "" : email.trim().toLowerCase()) + "|" + ip();
  }

  public void checkLock(String key) {
    long[] f = fails.get(key);
    if (f == null)
      return;
    long now = System.currentTimeMillis();
    if (f[2] > now) {
      long min = Math.max(1, (f[2] - now + 59_999) / 60_000);
      throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
          "Too many wrong passwords. Try again in " + min + " minute" + (min > 1 ? "s" : "") + ".");
    }
    if (f[2] != 0 && f[2] <= now)
      fails.remove(key);
  }

  public boolean failed(String key) {
    long now = System.currentTimeMillis();
    if (fails.size() > 20000)
      fails.clear();
    long[] f = fails.compute(key, (k, v) -> {
      if (v == null || now - v[1] > 900_000)
        return new long[] { 1, now, 0 };
      v[0]++;
      if (v[0] >= 5)
        v[2] = now + 900_000;
      return v;
    });
    return f[2] > now;
  }

  public void ok(String key) {
    fails.remove(key);
  }

  public long lockedCount() {
    long now = System.currentTimeMillis();
    return fails.values().stream().filter(f -> f[2] > now).count();
  }

  // ---------- audit trail ----------
  public void audit(String action, String actor, String role, Long rid, String detail) {
    try {
      M.AuditLog a = new M.AuditLog();
      a.action = action;
      a.actor = actor;
      a.role = role;
      a.restaurantId = rid;
      a.ip = ip();
      a.detail = detail == null ? null : (detail.length() > 480 ? detail.substring(0, 480) : detail);
      audits.save(a);
    } catch (Exception e) {
      log.warn("Audit write failed: {}", e.getMessage());
    }
  }
}
