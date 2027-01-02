package com.dineqbit;

import com.dineqbit.App.*;
import java.net.URI;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.web.bind.annotation.*;

/** Notifications: guests opt in from the customer app, restaurant admins send from the admin panel. */
@RestController
@RequestMapping("/api/push")
public class Push {
  private static final int SENDS_PER_DAY = 10;
  private final App.Api api;
  private final Platform pf;
  private final PushRepo subs;
  private final PushKeyRepo keyRepo;
  private final CustRepo custs;
  private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
  private final Map<String, Integer> sent = new ConcurrentHashMap<>();

  Push(App.Api api, Platform pf, PushRepo subs, CustRepo custs, PushKeyRepo keyRepo) {
    this.api = api;
    this.pf = pf;
    this.subs = subs;
    this.keyRepo = keyRepo;
    this.custs = custs;
  }

  @GetMapping("/key")
  public Map<String, String> key() throws Exception {
    return Map.of("key", keys()[0]);
  }

  @PostMapping("/subscribe")
  public synchronized Map<String, Object> subscribe(@RequestHeader(value = "X-Customer-Token", required = false) String token,
      @RequestBody Map<String, String> b) {
    String endpoint = b.getOrDefault("endpoint", ""), p256dh = b.getOrDefault("p256dh", ""), auth = b.getOrDefault("auth", "");
    if (!allowed(endpoint) || p256dh.length() > 120 || auth.length() > 40 || p256dh.isEmpty() || auth.isEmpty())
      throw api.bad("This browser cannot receive notifications");
    Restaurant r = api.rest();
    Customer c = token == null || token.isBlank() ? null : custs.findByToken(token);
    subs.upsert(endpoint, p256dh, auth, r.id, c != null && r.id.equals(c.restaurantId) ? c.id : null);
    return Map.of("ok", true);
  }

  @PostMapping("/unsubscribe")
  public Map<String, Object> unsubscribe(@RequestBody Map<String, String> b) {
    PushSub s = subs.findByEndpoint(b.getOrDefault("endpoint", ""));
    if (s != null) subs.delete(s);
    return Map.of("ok", true);
  }

  @GetMapping("/audience")
  public Map<String, Object> audience(@RequestHeader(value = "Authorization", required = false) String k) {
    Long rid = api.auth(k, true).restaurantId;
    List<PushSub> all = subs.findByRestaurantId(rid);
    Map<Long, String> people = new LinkedHashMap<>();
    for (PushSub s : all)
      if (s.customerId != null)
        custs.findById(s.customerId).filter(c -> c.deletedAt == null).ifPresent(c -> people.put(c.id, c.name));
    return Map.of("devices", all.size(), "people",
        people.entrySet().stream().map(e -> Map.of("id", e.getKey(), "name", String.valueOf(e.getValue()))).toList());
  }

  /** {name} in the title or message becomes each person's own name. */
  @PostMapping("/send")
  public Map<String, Object> send(@RequestHeader(value = "Authorization", required = false) String k,
      @RequestBody Map<String, String> b) throws Exception {
    Long rid = api.auth(k, true).restaurantId;
    String title = b.getOrDefault("title", "").trim(), body = b.getOrDefault("body", "").trim(), to = b.getOrDefault("to", "all");
    if (title.isEmpty() || body.isEmpty() || title.length() > 60 || body.length() > 200)
      throw api.bad("Enter a title (up to 60 letters) and a message (up to 200)");
    List<PushSub> targets = subs.findByRestaurantId(rid).stream()
        .filter(s -> to.equals("all") || to.equals(String.valueOf(s.customerId))).toList();
    if (targets.isEmpty()) throw api.bad("Nobody has turned on notifications yet");
    if (sent.merge(rid + ":" + LocalDate.now(), 1, Integer::sum) > SENDS_PER_DAY)
      throw api.bad("Daily limit reached. Too many messages make guests turn them off.");
    String[] keys = keys();
    List<CompletableFuture<Boolean>> jobs = new ArrayList<>();
    Queue<String> errors = new java.util.concurrent.ConcurrentLinkedQueue<>();
    for (PushSub s : targets) {
      String name = s.customerId == null ? "there"
          : custs.findById(s.customerId).map(c -> c.name).orElse("there");
      String json = "{\"title\":" + quote(title.replace("{name}", name)) + ",\"body\":" + quote(body.replace("{name}", name)) + "}";
      HttpRequest req = HttpRequest.newBuilder(URI.create(s.endpoint)).timeout(Duration.ofSeconds(15))
          .header("Authorization", WebPush.vapid(s.endpoint, keys[0], keys[1], "mailto:dineqbit@gmail.com"))
          .header("Content-Encoding", "aes128gcm").header("TTL", "14400").header("Urgency", "high")
          .POST(HttpRequest.BodyPublishers.ofByteArray(WebPush.encrypt(json.getBytes(StandardCharsets.UTF_8), s.p256dh, s.auth)))
          .build();
      jobs.add(http.sendAsync(req, HttpResponse.BodyHandlers.ofString()).thenApply(res -> {
        int code = res.statusCode();
        if (code >= 300) {
          errors.add(code + " " + res.body());
          System.err.println("Push failed: " + code + " " + res.body());
        }
        // gone, or made with another key: drop it so the phone registers again
        if (code == 401 || code == 403 || code == 404 || code == 410) subs.delete(s);
        return code < 300;
      }).exceptionally(e -> {
        errors.add(String.valueOf(e.getMessage()));
        System.err.println("Push failed: " + e);
        return false;
      }));
    }
    long ok = jobs.stream().filter(CompletableFuture::join).count();
    if (ok == 0) sent.merge(rid + ":" + LocalDate.now(), -1, Integer::sum); // nothing delivered: do not use up the daily limit
    String error = errors.isEmpty() ? "" : errors.peek();
    return Map.of("sent", ok, "failed", jobs.size() - ok, "error", error.length() > 150 ? error.substring(0, 150) : error);
  }

  void deliver(PushSub s, String title, String body) throws Exception {
    String[] keys = keys();
    String json = "{\"title\":" + quote(title) + ",\"body\":" + quote(body) + "}";
    http.sendAsync(HttpRequest.newBuilder(URI.create(s.endpoint)).timeout(Duration.ofSeconds(15))
        .header("Authorization", WebPush.vapid(s.endpoint, keys[0], keys[1], "mailto:dineqbit@gmail.com"))
        .header("Content-Encoding", "aes128gcm").header("TTL", "86400")
        .POST(HttpRequest.BodyPublishers.ofByteArray(WebPush.encrypt(json.getBytes(StandardCharsets.UTF_8), s.p256dh, s.auth)))
        .build(), HttpResponse.BodyHandlers.discarding());
  }

  /** Platform owner: one message to the subscribers of every restaurant. */
  @PostMapping("/broadcast")
  public Map<String, Object> broadcast(@RequestHeader(value = "Authorization", required = false) String k,
      @RequestBody Map<String, String> b) {
    api.sup(k);
    String title = b.getOrDefault("title", "").trim(), body = b.getOrDefault("body", "").trim();
    if (title.isEmpty() || body.isEmpty() || title.length() > 60 || body.length() > 200)
      throw api.bad("Enter a title (up to 60 letters) and a message (up to 200)");
    if (sent.merge("all:" + LocalDate.now(), 1, Integer::sum) > 3) throw api.bad("Daily limit of 3 platform messages reached");
    int n = 0;
    for (PushSub s : subs.findAll()) try { deliver(s, title, body); n++; } catch (Exception e) { /* skip a bad subscription */ }
    return Map.of("sent", n);
  }

  // Only the browser makers' push services: the server never calls any other address a client supplies.
  private static boolean allowed(String endpoint) {
    try {
      URI u = URI.create(endpoint);
      String h = u.getHost();
      return "https".equals(u.getScheme()) && h != null && endpoint.length() <= 600
          && (h.equals("fcm.googleapis.com") || h.endsWith(".push.services.mozilla.com")
              || h.endsWith(".push.apple.com") || h.endsWith(".notify.windows.com"));
    } catch (IllegalArgumentException e) {
      return false;
    }
  }

  private synchronized String[] keys() throws Exception {
    PushKey saved = keyRepo.findById(1L).orElse(null);
    if (saved == null) {
      String[] k = WebPush.newKeys();
      saved = new PushKey();
      saved.publicKey = k[0];
      saved.privateKey = k[1];
      keyRepo.save(saved);
    }
    return new String[] { saved.publicKey, saved.privateKey };
  }

  private static String quote(String s) {
    StringBuilder o = new StringBuilder("\"");
    for (char c : s.toCharArray()) {
      if (c == '"' || c == '\\') o.append('\\').append(c);
      else if (c < 32) o.append(' ');
      else o.append(c);
    }
    return o.append('"').toString();
  }
}
