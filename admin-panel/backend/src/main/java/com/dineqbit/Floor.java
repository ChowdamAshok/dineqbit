package com.dineqbit;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.web.bind.annotation.*;

/**
 * Who is sitting at which table. Kept in memory: it resets when the server
 * restarts.
 */
@RestController
public class Floor {
  static class Guest {
    String token, message;
    long seen;
    final String pid = UUID.randomUUID().toString();
  }

  static class Seat {
    final Map<String, Guest> guests = new HashMap<>();
    final Set<String> cleared = new HashSet<>();
    Boolean manual;
  }

  final Map<String, Seat> seats = new ConcurrentHashMap<>();
  final App.Api api;
  final CustRepo custs;

  public Floor(App.Api api, CustRepo custs) {
    this.api = api;
    this.custs = custs;
  }

  Seat seat(Long rid, int t) {
    return seats.computeIfAbsent(rid + ":" + t, k -> new Seat());
  }

  @PostMapping("/api/floor/{table}/here")
  Map<String, String> here(@PathVariable int table, @RequestBody Map<String, String> b,
      @RequestHeader(value = "X-Customer-Token", required = false) String token) {
    var r = api.rest();
    String device = b.getOrDefault("device", "");
    if (table < 1 || table > r.tableCount || device.isBlank() || device.length() > 64)
      return Map.of();
    Seat s = seat(r.id, table);
    boolean joined;
    Map<String, String> reply;
    synchronized (s) {
      if (s.cleared.contains(device) || (!s.guests.containsKey(device) && s.guests.size() >= 20))
        return Map.of();
      if (!s.guests.containsKey(device) && Boolean.FALSE.equals(s.manual))
        s.manual = null;
      joined = !s.guests.containsKey(device);
      Guest g = s.guests.computeIfAbsent(device, k -> new Guest());
      g.token = token;
      g.seen = System.currentTimeMillis();
      String m = g.message;
      g.message = null;
      reply = m == null ? Map.of() : Map.of("message", m);
    }
    if (joined)
      api.ping(r.id, "floor"); // tell open admin screens at once
    return reply;
  }

  @GetMapping("/api/floor")
  List<Map<String, Object>> floor(@RequestHeader(value = "Authorization", required = false) String k) {
    var u = api.auth(k, false);
    var r = api.activeOf(u.restaurantId);
    Set<Integer> ordering = new HashSet<>();
    for (var o : api.orders.findByRestaurantIdAndStatusIn(r.id, List.of("NEW", "ACCEPTED", "PREPARING", "READY")))
      ordering.add(o.tableNo);
    List<Map<String, Object>> out = new ArrayList<>();
    for (int t = 1; t <= r.tableCount; t++) {
      Seat s = seat(r.id, t);
      List<Map<String, Object>> people = new ArrayList<>();
      boolean occupied;
      synchronized (s) {
        s.guests.values().removeIf(g -> System.currentTimeMillis() - g.seen > 3_600_000L);
        for (Guest g : s.guests.values()) {
          Map<String, Object> p = new HashMap<>();
          var c = g.token == null || g.token.isBlank() ? null : custs.findByToken(g.token);
          if (c != null && c.restaurantId.equals(r.id)) {
            p.put("name", c.name);
            p.put("email", c.email);
            p.put("phone", c.phone);
          }
          p.put("pid", g.pid);
          p.put("ago", (System.currentTimeMillis() - g.seen) / 1000);
          people.add(p);
        }
        occupied = s.manual != null ? s.manual : !people.isEmpty() || ordering.contains(t);
      }
      out.add(Map.of("table", t, "occupied", occupied, "people", people));
    }
    return out;
  }

  @PostMapping("/api/floor/{table}/call/{pid}")
  void call(@PathVariable int table, @PathVariable String pid,
      @RequestHeader(value = "Authorization", required = false) String k) {
    var u = api.auth(k, false);
    Seat s = seat(u.restaurantId, table);
    boolean sent = false;
    synchronized (s) {
      for (Guest g : s.guests.values())
        if (g.pid.equals(pid)) {
          g.message = "Our staff would like to talk with you. Please call a waiter or visit the counter.";
          sent = true;
        }
    }
    if (!sent)
      throw api.bad("This guest is no longer at the table");
  }

  @PutMapping("/api/floor/{table}")
  void set(@PathVariable int table, @RequestParam boolean occupied,
      @RequestHeader(value = "Authorization", required = false) String k) {
    var u = api.auth(k, false);
    Seat s = seat(u.restaurantId, table);
    synchronized (s) {
      s.manual = occupied;
      if (!occupied) {
        s.cleared.addAll(s.guests.keySet());
        s.guests.clear();
      } else
        s.cleared.clear();
    }
    api.ping(u.restaurantId, "floor");
  }
}
