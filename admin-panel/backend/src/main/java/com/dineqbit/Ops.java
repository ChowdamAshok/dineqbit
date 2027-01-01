package com.dineqbit;

import com.dineqbit.App.*;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.servlet.http.HttpServletRequest;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.sql.Timestamp;
import java.time.*;
import java.util.*;
import java.util.function.Supplier;
import javax.sql.DataSource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

/**
 * Platform-owner endpoints: subscriptions, usage and storage, support inbox,
 * maintenance mode, security health, logs, backups and database health.
 */
@RestController
@RequestMapping("/api")
public class Ops {
  final App.Api api;
  final PlanService plans;
  final Platform pf;
  final Backup backup;
  final RestRepo rests;
  final SubRepo subs;
  final SubPayRepo pays;
  final TicketRepo tickets;
  final TicketMsgRepo msgs;
  final StaffRepo staff;
  final AuditRepo audits;
  final BackupRepo recs;
  final JdbcTemplate jdbc;
  final DataSource ds;
  @PersistenceContext
  EntityManager em;
  @Value("${app.jwt-secret}")
  String secret;
  @Value("${app.log-dir:logs}")
  String logDir;

  public Ops(App.Api api, PlanService plans, Platform pf, Backup backup, RestRepo rests, SubRepo subs, SubPayRepo pays,
      TicketRepo tickets, TicketMsgRepo msgs, StaffRepo staff, AuditRepo audits, BackupRepo recs, JdbcTemplate jdbc,
      DataSource ds) {
    this.api = api;
    this.plans = plans;
    this.pf = pf;
    this.backup = backup;
    this.rests = rests;
    this.subs = subs;
    this.pays = pays;
    this.tickets = tickets;
    this.msgs = msgs;
    this.staff = staff;
    this.audits = audits;
    this.recs = recs;
    this.jdbc = jdbc;
    this.ds = ds;
  }

  StaffUser sup(String k) {
    return api.sup(k);
  }

  static Instant inst(Object o) {
    if (o instanceof Timestamp t)
      return t.toInstant();
    if (o instanceof OffsetDateTime t)
      return t.toInstant();
    if (o instanceof java.util.Date d)
      return d.toInstant();
    return null;
  }

  static double dbl(Object o) {
    return o instanceof Number n ? n.doubleValue() : 0;
  }

  static <T> T safe(Supplier<T> s) {
    try {
      return s.get();
    } catch (Exception e) {
      return null;
    }
  }

  /**
   * Public: the customer, admin and kitchen apps ask this to know whether to show
   * the maintenance screen.
   */
  @GetMapping("/status")
  Map<String, Object> status() {
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("maintenance", pf.maintenance);
    m.put("message", pf.maintenanceMessage);
    m.put("since", pf.maintenanceSince);
    return m;
  }

  // ---------- plans, subscriptions and billing ----------
  @GetMapping("/platform/plans")
  Map<String, Object> planList(@RequestHeader(value = "Authorization", required = false) String k) {
    sup(k);
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("plans", Plans.ALL);
    m.put("featureLabels", Plans.FEATURES);
    return m;
  }

  @PutMapping("/platform/plans")
  Map<String, Object> planSave(@RequestHeader(value = "Authorization", required = false) String k,
      @RequestBody Map<String, Object> b) {
    StaffUser u = sup(k);
    try {
      com.fasterxml.jackson.databind.ObjectMapper om = new com.fasterxml.jackson.databind.ObjectMapper();
      List<Plans.Plan> in = om.convertValue(b.get("plans"),
          new com.fasterxml.jackson.core.type.TypeReference<List<Plans.Plan>>() {
          });
      List<Plans.Plan> ok = Plans.clean(in);
      for (Plans.Plan p : ok)
        pf.save("plan_" + p.id(), om.writeValueAsString(p));
      Plans.update(ok);
      plans.clearAll();
      pf.audit("PLANS_EDITED", u.email, u.role, null, "Plan prices, limits or features were edited");
    } catch (IllegalArgumentException e) {
      throw api.bad(e.getMessage());
    } catch (Exception e) {
      e.printStackTrace();
      throw api.bad("Plans could not be saved: "
          + org.springframework.core.NestedExceptionUtils.getMostSpecificCause(e).getMessage());
    }
    return planList(k);
  }

  @PostMapping("/platform/plans/reset")
  Map<String, Object> planReset(@RequestHeader(value = "Authorization", required = false) String k) {
    StaffUser u = sup(k);
    for (Plans.Plan p : Plans.DEFAULTS)
      pf.settings.deleteById("plan_" + p.id());
    Plans.update(Plans.DEFAULTS);
    plans.clearAll();
    pf.audit("PLANS_RESET", u.email, u.role, null, "Plans restored to the built-in defaults");
    return planList(k);
  }

  double mrrOf(PlanService.Eff e) {
    if ("FREE".equals(e.storedPlan()) || "EXPIRED".equals(e.status()))
      return 0;
    Plans.Plan p = Plans.get(e.storedPlan());
    return "YEARLY".equals(e.cycle()) ? p.yearly() / 12.0 : p.monthly();
  }

  @GetMapping("/platform/subscriptions")
  List<Map<String, Object>> subList(@RequestHeader(value = "Authorization", required = false) String k) {
    sup(k);
    Map<Long, M.SubPayment> last = new HashMap<>();
    for (M.SubPayment p : pays.findTop200ByOrderByIdDesc())
      last.putIfAbsent(p.restaurantId, p);
    List<Map<String, Object>> out = new ArrayList<>();
    for (Restaurant r : rests.findAll()) {
      PlanService.Eff e = plans.eff(r.id);
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("id", r.id);
      m.put("name", r.name);
      m.put("code", r.code);
      m.put("active", r.active);
      m.put("plan", e.storedPlan());
      m.put("effectivePlan", e.planId());
      m.put("status", e.status());
      m.put("cycle", e.cycle());
      m.put("expiresAt", e.expiresAt());
      m.put("daysLeft", e.daysLeft());
      m.put("mrr", Math.round(mrrOf(e)));
      M.SubPayment lp = last.get(r.id);
      m.put("lastPayment", lp == null ? null : Map.of("amount", lp.amount, "at", lp.createdAt, "plan", lp.plan));
      out.add(m);
    }
    return out;
  }

  @PutMapping("/platform/restaurants/{id}/subscription")
  Map<String, Object> subSet(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id,
      @RequestBody Map<String, Object> b) {
    StaffUser u = sup(k);
    Restaurant r = rests.findById(id).orElseThrow(() -> api.bad("Restaurant not found"));
    String plan = String.valueOf(b.getOrDefault("plan", "FREE"));
    if (!Plans.valid(plan))
      throw api.bad("Unknown plan");
    String cycle = "YEARLY".equals(b.get("cycle")) ? "YEARLY" : "MONTHLY";
    M.Subscription s = subs.findByRestaurantId(id);
    Instant now = Instant.now(), base = now, exp = null;
    String given = b.get("expiresAt") == null ? "" : String.valueOf(b.get("expiresAt")).trim();
    if (!"FREE".equals(plan)) {
      if (!given.isEmpty()) {
        try {
          exp = LocalDate.parse(given.substring(0, 10)).plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant()
              .minusSeconds(1);
        } catch (Exception e) {
          throw api.bad("Use a valid expiry date");
        }
      } else {
        if (s != null && plan.equals(s.plan) && s.expiresAt != null && s.expiresAt.isAfter(now))
          base = s.expiresAt;
        exp = PlanService.addPeriod(base, cycle);
      }
    }
    M.Subscription sv = plans.ensure(id, plan, cycle, exp);
    sv.notes = api.clean(String.valueOf(b.getOrDefault("notes", "")), 500);
    subs.save(sv);
    plans.clear(id);
    if (Boolean.TRUE.equals(b.get("recordPayment")) && !"FREE".equals(plan)) {
      Plans.Plan p = Plans.get(plan);
      M.SubPayment pay = new M.SubPayment();
      pay.restaurantId = id;
      pay.plan = plan;
      pay.cycle = cycle;
      pay.amount = b.get("amount") instanceof Number n ? n.doubleValue()
          : ("YEARLY".equals(cycle) ? p.yearly() : p.monthly());
      pay.method = api.clean(String.valueOf(b.getOrDefault("method", "MANUAL")), 30) == null ? "MANUAL"
          : api.clean(String.valueOf(b.getOrDefault("method", "MANUAL")), 30);
      pay.reference = api.clean(String.valueOf(b.getOrDefault("reference", "")), 60);
      pay.periodStart = base;
      pay.periodEnd = exp;
      pay.recordedBy = u.email;
      pays.save(pay);
    }
    pf.audit("PLAN_CHANGED", u.email, u.role, id,
        r.name + " -> " + plan + " " + cycle + (exp == null ? "" : " until " + exp.toString().substring(0, 10)));
    PlanService.Eff e = plans.eff(id);
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("plan", e.storedPlan());
    m.put("status", e.status());
    m.put("expiresAt", e.expiresAt());
    return m;
  }

  @GetMapping("/platform/payments")
  List<Map<String, Object>> payList(@RequestHeader(value = "Authorization", required = false) String k) {
    sup(k);
    Map<Long, String> names = new HashMap<>();
    for (Restaurant r : rests.findAll())
      names.put(r.id, r.name);
    List<Map<String, Object>> out = new ArrayList<>();
    for (M.SubPayment p : pays.findTop200ByOrderByIdDesc()) {
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("id", p.id);
      m.put("restaurantId", p.restaurantId);
      m.put("restaurant", names.getOrDefault(p.restaurantId, "Deleted"));
      m.put("plan", p.plan);
      m.put("cycle", p.cycle);
      m.put("amount", p.amount);
      m.put("method", p.method);
      m.put("reference", p.reference);
      m.put("periodStart", p.periodStart);
      m.put("periodEnd", p.periodEnd);
      m.put("createdAt", p.createdAt);
      out.add(m);
    }
    return out;
  }

  // ---------- usage analytics and storage ----------
  static final Object[][] ROW_BYTES = { { "Ord", 900 }, { "MenuItem", 400 }, { "Customer", 350 }, { "Feedback", 450 },
      { "Promo", 600 }, { "Req", 150 }, { "StaffUser", 300 }, { "Coupon", 300 }, { "Reservation", 350 },
      { "Refund", 300 }, { "Ticket", 400 }, { "TicketMsg", 500 }, { "InventoryItem", 250 } };
  volatile Object[] usageCache = new Object[] { 0L, null };

  @SuppressWarnings("unchecked")
  Map<Long, Map<String, Long>> rowCounts() {
    if ((Long) usageCache[0] > System.currentTimeMillis())
      return (Map<Long, Map<String, Long>>) usageCache[1];
    Map<Long, Map<String, Long>> out = new HashMap<>();
    for (Object[] e : ROW_BYTES) {
      String n = (String) e[0];
      try {
        for (Object[] row : em.createQuery(
            "select x.restaurantId, count(x) from " + n + " x where x.restaurantId is not null group by x.restaurantId",
            Object[].class).getResultList())
          out.computeIfAbsent(((Number) row[0]).longValue(), z -> new HashMap<>()).put(n,
              ((Number) row[1]).longValue());
      } catch (Exception ex) {
        /* entity not present: skip */ }
    }
    usageCache = new Object[] { System.currentTimeMillis() + 60_000, out };
    return out;
  }

  static Timestamp ts(Instant i) {
    return Timestamp.from(i);
  }

  @GetMapping("/platform/overview")
  Map<String, Object> overview(@RequestHeader(value = "Authorization", required = false) String k) {
    sup(k);
    Instant now = Instant.now();
    List<Restaurant> all = rests.findAll();
    Map<String, Object> m = new LinkedHashMap<>();
    double mrr = 0;
    int paying = 0, expired = 0;
    List<Map<String, Object>> expiring = new ArrayList<>();
    Map<String, Integer> byPlan = new LinkedHashMap<>();
    for (Plans.Plan p : Plans.ALL)
      byPlan.put(p.id(), 0);
    for (Restaurant r : all) {
      PlanService.Eff e = plans.eff(r.id);
      mrr += mrrOf(e);
      if (mrrOf(e) > 0)
        paying++;
      if ("EXPIRED".equals(e.status()))
        expired++;
      byPlan.merge(e.planId(), 1, Integer::sum);
      if ("EXPIRING".equals(e.status()) || "EXPIRED".equals(e.status())) {
        Map<String, Object> x = new LinkedHashMap<>();
        x.put("id", r.id);
        x.put("name", r.name);
        x.put("plan", e.storedPlan());
        x.put("daysLeft", e.daysLeft());
        x.put("status", e.status());
        expiring.add(x);
      }
    }
    Long todayN = safe(() -> jdbc.queryForObject("select count(*) from orders where created_at >= ?", Long.class,
        ts(LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant())));
    long today = todayN == null ? 0 : todayN;
    List<Map<String, Object>> g = safe(() -> jdbc.queryForList(
        "select count(*) c, coalesce(sum(total),0) r from orders where created_at > ? and status <> 'CANCELLED'",
        ts(now.minusSeconds(30L * 86400))));
    m.put("restaurants", all.size());
    m.put("active", all.stream().filter(r -> r.active).count());
    m.put("paying", paying);
    m.put("expired", expired);
    m.put("mrr", Math.round(mrr));
    m.put("byPlan", byPlan);
    m.put("expiring", expiring);
    m.put("ordersToday", today);
    m.put("orders30", g == null || g.isEmpty() ? 0 : dbl(g.get(0).get("c")));
    m.put("gmv30", g == null || g.isEmpty() ? 0 : dbl(g.get(0).get("r")));
    m.put("openTickets", tickets.countByStatusIn(List.of("OPEN", "IN_PROGRESS")));
    m.put("maintenance", pf.maintenance);
    List<M.BackupRec> bl = recs.findTop60ByOrderByIdDesc();
    M.BackupRec lb = bl.stream().filter(x -> "OK".equals(x.status)).findFirst().orElse(null);
    m.put("lastBackupAt", lb == null ? null : lb.createdAt);
    return m;
  }

  @GetMapping("/platform/analytics")
  Map<String, Object> analytics(@RequestHeader(value = "Authorization", required = false) String k) {
    sup(k);
    Instant now = Instant.now();
    Map<Long, Map<String, Object>> by = new HashMap<>();
    List<Map<String, Object>> g = safe(() -> jdbc.queryForList(
        "select restaurant_id, count(*) c30, coalesce(sum(total),0) r30, count(*) filter (where created_at > ?) c7, max(created_at) last_at from orders where created_at > ? and status <> 'CANCELLED' group by restaurant_id",
        ts(now.minusSeconds(7L * 86400)), ts(now.minusSeconds(30L * 86400))));
    if (g != null)
      for (Map<String, Object> row : g)
        by.put(((Number) row.get("restaurant_id")).longValue(), row);
    List<Map<String, Object>> daily = safe(() -> jdbc.queryForList(
        "select to_char(created_at at time zone 'UTC','YYYY-MM-DD') d, count(*) c, coalesce(sum(total),0) r from orders where created_at > ? and status <> 'CANCELLED' group by 1 order by 1",
        ts(now.minusSeconds(14L * 86400))));
    Map<Long, Map<String, Long>> counts = rowCounts();
    long monthStart = App.Api.monthStart().toEpochMilli();
    List<Map<String, Object>> out = new ArrayList<>();
    long totalBytes = 0;
    Map<Long, Long> monthOrders = new HashMap<>();
    List<Map<String, Object>> mo = safe(() -> jdbc.queryForList(
        "select restaurant_id, count(*) c from orders where created_at >= ? group by restaurant_id",
        ts(Instant.ofEpochMilli(monthStart))));
    if (mo != null)
      for (Map<String, Object> r : mo)
        monthOrders.put(((Number) r.get("restaurant_id")).longValue(), ((Number) r.get("c")).longValue());
    for (Restaurant r : rests.findAll()) {
      PlanService.Eff e = plans.eff(r.id);
      Map<String, Long> c = counts.getOrDefault(r.id, Map.of());
      long bytes = 0, rows = 0;
      for (Object[] e2 : ROW_BYTES) {
        long n = c.getOrDefault((String) e2[0], 0L);
        rows += n;
        bytes += n * (int) e2[1];
      }
      Map<String, Object> o = by.get(r.id);
      Map<String, Object> m = new LinkedHashMap<>();
      long limit = (long) e.plan().storageMb() * 1024 * 1024;
      totalBytes += bytes;
      m.put("id", r.id);
      m.put("name", r.name);
      m.put("code", r.code);
      m.put("active", r.active);
      m.put("plan", e.planId());
      m.put("status", e.status());
      m.put("tables", r.tableCount);
      m.put("orders30", o == null ? 0 : dbl(o.get("c30")));
      m.put("revenue30", o == null ? 0 : dbl(o.get("r30")));
      m.put("orders7", o == null ? 0 : dbl(o.get("c7")));
      m.put("lastOrderAt", o == null ? null : inst(o.get("last_at")));
      m.put("ordersMonth", monthOrders.getOrDefault(r.id, 0L));
      m.put("ordersLimit", e.plan().maxOrdersMonth());
      m.put("menuItems", c.getOrDefault("MenuItem", 0L));
      m.put("menuLimit", e.plan().maxMenu());
      m.put("staff", c.getOrDefault("StaffUser", 0L));
      m.put("customers", c.getOrDefault("Customer", 0L));
      m.put("rows", rows);
      m.put("estBytes", bytes);
      m.put("storageLimitBytes", limit);
      m.put("storagePct", limit == 0 ? 0 : Math.round(bytes * 1000.0 / limit) / 10.0);
      out.add(m);
    }
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("restaurants", out);
    m.put("daily", daily == null ? List.of() : daily);
    m.put("estimatedBytes", totalBytes);
    m.put("dbSizeBytes", safe(() -> jdbc.queryForObject("select pg_database_size(current_database())", Long.class)));
    m.put("note",
        "Per-restaurant storage is estimated from row counts; the database size is measured. Dish photos are links, not stored here.");
    return m;
  }

  // ---------- support inbox ----------
  @GetMapping("/platform/tickets")
  List<M.Ticket> pTickets(@RequestHeader(value = "Authorization", required = false) String k,
      @RequestParam(defaultValue = "") String status) {
    sup(k);
    List<M.Ticket> l = tickets.findTop300ByOrderByUpdatedAtDesc();
    return status.isBlank() ? l : l.stream().filter(t -> status.equals(t.status)).toList();
  }

  @GetMapping("/platform/tickets/{id}")
  Map<String, Object> pTicket(@RequestHeader(value = "Authorization", required = false) String k,
      @PathVariable Long id) {
    sup(k);
    M.Ticket t = tickets.findById(id).orElseThrow(() -> api.bad("Ticket not found"));
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("ticket", t);
    m.put("messages", msgs.findByTicketIdOrderByIdAsc(id));
    PlanService.Eff e = plans.eff(t.restaurantId);
    m.put("plan", e.planId());
    return m;
  }

  @PostMapping("/platform/tickets/{id}/reply")
  M.TicketMsg pReply(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id,
      @RequestBody Map<String, Object> b) {
    StaffUser u = sup(k);
    M.Ticket t = tickets.findById(id).orElseThrow(() -> api.bad("Ticket not found"));
    String text = api.clean(String.valueOf(b.getOrDefault("message", "")), 2000);
    if (text == null)
      throw api.bad("Write a reply first");
    M.TicketMsg m = new M.TicketMsg();
    m.ticketId = id;
    m.restaurantId = t.restaurantId;
    m.author = "PLATFORM";
    m.authorName = u.name == null ? "DineQbit support" : u.name;
    m.body = text;
    m = msgs.save(m);
    if ("OPEN".equals(t.status))
      t.status = "IN_PROGRESS";
    t.lastReplyBy = "PLATFORM";
    t.updatedAt = Instant.now();
    tickets.save(t);
    return m;
  }

  @PatchMapping("/platform/tickets/{id}/status")
  M.Ticket pTicketStatus(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id,
      @RequestParam String value) {
    sup(k);
    if (!List.of("OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED").contains(value))
      throw api.bad("Unknown status");
    M.Ticket t = tickets.findById(id).orElseThrow(() -> api.bad("Ticket not found"));
    t.status = value;
    t.updatedAt = Instant.now();
    return tickets.save(t);
  }

  // ---------- maintenance mode ----------
  // DineQbit customer care contact: anyone can read it, only the platform owner
  // can change it
  @GetMapping("/support")
  public Map<String, String> support() {
    return Map.of("phone", setting("support_phone", ""), "email", setting("support_email", "dineqbit@gmail.com"));
  }

  @PutMapping("/platform/support")
  public Map<String, String> supportSave(@RequestHeader(value = "Authorization", required = false) String k,
      @RequestBody Map<String, String> b) {
    sup(k);
    String phone = phoneOf(b.get("phone")), email = String.valueOf(b.getOrDefault("email", "")).trim();
    if (!email.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+") || email.length() > 120)
      throw api.bad("Enter a valid email");
    pf.save("support_phone", phone);
    pf.save("support_email", email);
    return support();
  }

  @PutMapping("/platform/restaurants/{id}/phone")
  public Map<String, String> restaurantPhone(@RequestHeader(value = "Authorization", required = false) String k,
      @PathVariable Long id, @RequestBody Map<String, String> b) {
    sup(k);
    var r = rests.findById(id).orElseThrow(() -> api.bad("Restaurant not found"));
    r.phone = phoneOf(b.get("phone"));
    rests.save(r);
    api.byId.clear();
    api.byCode.clear();
    return Map.of("phone", r.phone);
  }

  private String setting(String key, String def) {
    return pf.settings.findById(key).map(x -> x.val).orElse(def);
  }

  private String phoneOf(String raw) {
    String p = raw == null ? "" : raw.trim();
    if (!p.isEmpty() && !p.matches("[+0-9 ()-]{6,20}"))
      throw api.bad("Enter a valid phone number");
    return p;
  }

  @GetMapping("/platform/maintenance")
  Map<String, Object> mGet(@RequestHeader(value = "Authorization", required = false) String k) {
    sup(k);
    return status();
  }

  @PutMapping("/platform/maintenance")
  Map<String, Object> mSet(@RequestHeader(value = "Authorization", required = false) String k,
      @RequestBody Map<String, Object> b) {
    StaffUser u = sup(k);
    boolean on = Boolean.TRUE.equals(b.get("enabled"));
    String msg = api.clean(String.valueOf(b.getOrDefault("message", "")), 300);
    pf.setMaintenance(on, msg == null ? "" : msg);
    pf.audit(on ? "MAINTENANCE_ON" : "MAINTENANCE_OFF", u.email, u.role, null, msg);
    return status();
  }

  // ---------- security health, audit trail and logs ----------
  Map<String, Object> check(String id, String label, String level, String detail) {
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("id", id);
    m.put("label", label);
    m.put("level", level);
    m.put("detail", detail);
    return m;
  }

  @GetMapping("/platform/security")
  Map<String, Object> security(@RequestHeader(value = "Authorization", required = false) String k) {
    sup(k);
    List<Map<String, Object>> c = new ArrayList<>();
    HttpServletRequest q = api.httpReq();
    boolean weak = secret.length() < 32 || secret.startsWith("dineqbit-dev-secret") || secret.startsWith("put-a-long")
        || secret.startsWith("change-this");
    c.add(check("jwt", "Login token secret", weak ? "fail" : "ok",
        weak ? "JWT_SECRET is a placeholder or shorter than 32 characters. Set your own long random value."
            : "A strong secret is in use."));
    List<String> o = pf.origins();
    boolean open = o.contains("*");
    c.add(check("cors", "Allowed websites (CORS)", open ? (pf.prod() ? "fail" : "warn") : o.isEmpty() ? "warn" : "ok",
        open ? "Any website can call the API. Set CORS_ORIGINS to your panel and customer URLs before going live."
            : o.isEmpty() ? "No origins are allowed - browsers on other sites will be refused."
                : o.size() + " origin(s) allowed."));
    boolean https = q != null && (q.isSecure() || "https".equalsIgnoreCase(q.getHeader("X-Forwarded-Proto")));
    c.add(check("https", "Encrypted connection (HTTPS)", https ? "ok" : (pf.prod() ? "fail" : "warn"),
        https ? "This request arrived over HTTPS." : "This request was not HTTPS. Use HTTPS on your live site."));
    c.add(check("rate", "Rate limiting", "ok",
        "Login, sign-up, orders and public forms are limited per minute per device."));
    c.add(check("lock", "Login lock-out", "ok",
        "5 wrong passwords lock that email on that device for 15 minutes. Locked right now: " + pf.lockedCount()
            + "."));
    c.add(check("pw", "Password rules", "ok",
        "New passwords need 8 or more characters. Passwords are stored hashed (bcrypt)."));
    c.add(check("hdr", "Security headers", "ok",
        "nosniff, frame-deny, no-referrer and HSTS (on HTTPS) are sent on every response."));
    long fails = audits.countByActionAndTsAfter("LOGIN_FAILED", Instant.now().minusSeconds(86400));
    c.add(check("fails", "Failed sign-ins (24 hours)", fails > 25 ? "warn" : "ok",
        fails + " failed sign-in attempt" + (fails == 1 ? "" : "s") + "."));
    M.BackupRec lb = recs.findTop60ByOrderByIdDesc().stream().filter(x -> "OK".equals(x.status)).findFirst()
        .orElse(null);
    long ageH = lb == null ? -1 : Duration.between(lb.createdAt, Instant.now()).toHours();
    c.add(check("backup", "Database backup", lb == null ? "fail" : ageH > 26 ? "warn" : "ok",
        lb == null ? "No successful backup yet. Run one from the Backups page."
            : "Last good backup " + ageH + " hour(s) ago."));
    c.add(check("maint", "Maintenance mode", "ok",
        pf.maintenance ? "ON - customers and restaurants are seeing the maintenance screen."
            : "Off - the platform is open."));
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("checks", c);
    m.put("env", pf.prod() ? "production" : "development");
    return m;
  }

  @GetMapping("/platform/audit")
  List<Map<String, Object>> audit(@RequestHeader(value = "Authorization", required = false) String k,
      @RequestParam(defaultValue = "") String q) {
    sup(k);
    String f = q.trim().toLowerCase();
    List<Map<String, Object>> out = new ArrayList<>();
    for (M.AuditLog a : audits.findTop300ByOrderByIdDesc()) {
      String line = (a.action + " " + a.actor + " " + a.detail + " " + a.ip).toLowerCase();
      if (!f.isEmpty() && !line.contains(f))
        continue;
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("id", a.id);
      m.put("ts", a.ts);
      m.put("action", a.action);
      m.put("actor", a.actor);
      m.put("role", a.role);
      m.put("restaurantId", a.restaurantId);
      m.put("ip", a.ip);
      m.put("detail", a.detail);
      out.add(m);
    }
    return out;
  }

  @GetMapping("/platform/logs")
  Map<String, Object> logs(@RequestHeader(value = "Authorization", required = false) String k,
      @RequestParam(defaultValue = "200") int lines, @RequestParam(defaultValue = "ALL") String level,
      @RequestParam(defaultValue = "") String q) {
    sup(k);
    Path p = Paths.get(logDir).toAbsolutePath().normalize().resolve("dineqbit.log");
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("file", p.toString());
    if (!Files.exists(p)) {
      m.put("lines", List.of());
      m.put("message", "No log file yet");
      return m;
    }
    int want = Math.max(20, Math.min(1000, lines));
    List<String> out = new ArrayList<>();
    try (RandomAccessFile f = new RandomAccessFile(p.toFile(), "r")) {
      long len = f.length(), from = Math.max(0, len - 600_000);
      f.seek(from);
      byte[] buf = new byte[(int) (len - from)];
      f.readFully(buf);
      String[] all = new String(buf, StandardCharsets.UTF_8).split("\\r?\\n");
      String fq = q.trim().toLowerCase();
      for (int i = all.length - 1; i >= 0 && out.size() < want; i--) {
        String ln = all[i];
        if (ln.isBlank())
          continue;
        if ("ERROR".equals(level) && !ln.contains(" ERROR "))
          continue;
        if ("WARN".equals(level) && !(ln.contains(" ERROR ") || ln.contains(" WARN ")))
          continue;
        if (!fq.isEmpty() && !ln.toLowerCase().contains(fq))
          continue;
        out.add(ln);
      }
    } catch (Exception e) {
      m.put("message", "Could not read the log: " + e.getMessage());
    }
    m.put("lines", out);
    return m;
  }

  // ---------- backups ----------
  @GetMapping("/platform/backups")
  Map<String, Object> bList(@RequestHeader(value = "Authorization", required = false) String k) {
    sup(k);
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("backups", recs.findTop60ByOrderByIdDesc());
    m.put("folder", backup.folder().toString());
    m.put("keep", backup.keep);
    m.put("enabled", backup.enabled);
    m.put("schedule", "Every night at 02:30 server time");
    return m;
  }

  @PostMapping("/platform/backups/run")
  M.BackupRec bRun(@RequestHeader(value = "Authorization", required = false) String k) {
    StaffUser u = sup(k);
    return backup.run("MANUAL (" + u.email + ")");
  }

  M.BackupRec rec(Long id) {
    return recs.findById(id).orElseThrow(() -> api.bad("Backup not found"));
  }

  @PostMapping("/platform/backups/{id}/verify")
  Map<String, Object> bVerify(@RequestHeader(value = "Authorization", required = false) String k,
      @PathVariable Long id) {
    sup(k);
    return backup.verify(rec(id));
  }

  @GetMapping("/platform/backups/{id}/download")
  ResponseEntity<Resource> bDownload(@RequestHeader(value = "Authorization", required = false) String k,
      @PathVariable Long id) throws Exception {
    StaffUser u = sup(k);
    M.BackupRec r = rec(id);
    Path p = backup.file(r);
    if (!Files.exists(p))
      throw api.bad("The backup file is no longer on the server");
    pf.audit("BACKUP_DOWNLOAD", u.email, u.role, null, r.fileName);
    return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + r.fileName + "\"")
        .contentType(MediaType.APPLICATION_OCTET_STREAM).contentLength(Files.size(p)).body(new FileSystemResource(p));
  }

  @DeleteMapping("/platform/backups/{id}")
  void bDelete(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id)
      throws Exception {
    StaffUser u = sup(k);
    M.BackupRec r = rec(id);
    if (r.fileName != null)
      Files.deleteIfExists(backup.file(r));
    recs.deleteById(id);
    pf.audit("BACKUP_DELETED", u.email, u.role, null, r.fileName);
  }

  // ---------- database performance ----------
  @GetMapping("/platform/db")
  Map<String, Object> db(@RequestHeader(value = "Authorization", required = false) String k) {
    sup(k);
    Map<String, Object> m = new LinkedHashMap<>();
    long t0 = System.nanoTime();
    Integer one = safe(() -> jdbc.queryForObject("select 1", Integer.class));
    m.put("pingMs", one == null ? null : (System.nanoTime() - t0) / 1_000_000);
    String ver = safe(() -> jdbc.queryForObject("select version()", String.class));
    m.put("engine", ver == null ? null : ver.split(" on ")[0]);
    m.put("sizeBytes", safe(() -> jdbc.queryForObject("select pg_database_size(current_database())", Long.class)));
    m.put("tables", safe(() -> jdbc.queryForList(
        "select relname as name, n_live_tup as rows, pg_total_relation_size(relid) as bytes from pg_stat_user_tables order by pg_total_relation_size(relid) desc limit 12")));
    m.put("indexCount",
        safe(() -> jdbc.queryForObject("select count(*) from pg_indexes where schemaname = 'public'", Long.class)));
    m.put("deadRows",
        safe(() -> jdbc.queryForObject("select coalesce(sum(n_dead_tup),0) from pg_stat_user_tables", Long.class)));
    m.put("cacheHitPct", safe(() -> jdbc.queryForObject(
        "select round(100.0 * sum(blks_hit) / nullif(sum(blks_hit) + sum(blks_read), 0), 1) from pg_stat_database where datname = current_database()",
        Double.class)));
    m.put("lastAnalyzedAt", safe(() -> inst(jdbc.queryForObject(
        "select greatest(max(last_analyze), max(last_autoanalyze)) from pg_stat_user_tables", Timestamp.class))));
    if (ds instanceof com.zaxxer.hikari.HikariDataSource h && h.getHikariPoolMXBean() != null) {
      var mb = h.getHikariPoolMXBean();
      Map<String, Object> pool = new LinkedHashMap<>();
      pool.put("active", mb.getActiveConnections());
      pool.put("idle", mb.getIdleConnections());
      pool.put("total", mb.getTotalConnections());
      pool.put("waiting", mb.getThreadsAwaitingConnection());
      pool.put("max", h.getMaximumPoolSize());
      m.put("pool", pool);
    }
    m.put("requests", pf.latency());
    return m;
  }

  @PostMapping("/platform/db/analyze")
  Map<String, Object> dbAnalyze(@RequestHeader(value = "Authorization", required = false) String k) {
    StaffUser u = sup(k);
    long t0 = System.currentTimeMillis();
    jdbc.execute("ANALYZE");
    pf.audit("DB_ANALYZE", u.email, u.role, null, "Statistics refreshed");
    return Map.of("ok", true, "ms", System.currentTimeMillis() - t0);
  }
}
