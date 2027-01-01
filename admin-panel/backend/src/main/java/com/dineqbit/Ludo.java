package com.dineqbit;

import java.security.SecureRandom;
import java.util.*;
import com.dineqbit.App.Customer;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/**
 * Table-to-table Ludo. Kept in memory: works on ONE server instance; games
 * reset on restart.
 */
@RestController
@RequestMapping("/api/ludo")
public class Ludo {
    private static class Person {
        Long rest;
        String id, name, table, invite;
        long seen;
    }

    private static class Room {
        Long rest;
        String code, left;
        int size;
        boolean started;
        long used, seq;
        Object state;
        final List<Person> players = new ArrayList<>();
    }

    private final Map<String, Person> people = new HashMap<>();
    private final Map<String, Room> rooms = new HashMap<>();
    private final SecureRandom random = new SecureRandom();

    private record Known(Customer customer, long at) {
    }

    private final Map<String, Known> known = new HashMap<>(); // used only inside synchronized methods
    private final CustRepo customers;

    Ludo(CustRepo customers) {
        this.customers = customers;
    }

    /** Who is calling comes from the login token, never from the request body. */
    private Person person(String token, Map<String, Object> b) {
        // games poll often: remember a login for 30s instead of asking the database
        // every time
        Known k = token == null ? null : known.get(token);
        Customer c = k != null && now() - k.at() < 30_000 ? k.customer() : null;
        if (c == null && token != null && !token.isBlank()) {
            c = customers.findByToken(token);
            if (c != null)
                known.put(token, new Known(c, now()));
        }
        if (c == null)
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please log in to play online");
        final Customer me = c; // lambdas need a final variable
        Person p = people.computeIfAbsent(me.restaurantId + ":" + me.id, key -> {
            Person n = new Person();
            n.id = code(8);
            return n;
        });
        p.rest = c.restaurantId;
        p.name = c.name;
        p.table = text(b, "table", 4);
        p.seen = now();
        return p;
    }

    /**
     * Heartbeat from the game zone: who else is free, and has anyone invited me?
     */
    @PostMapping("/here")
    public synchronized Map<String, Object> here(
            @RequestHeader(value = "X-Customer-Token", required = false) String token,
            @RequestBody Map<String, Object> b) {
        clean();
        Person me = person(token, b);
        List<Map<String, Object>> free = new ArrayList<>();
        for (Person p : people.values())
            if (p != me && p.rest.equals(me.rest) && now() - p.seen < 8000)
                free.add(Map.of("id", p.id, "name", p.name, "table", p.table));
        Map<String, Object> out = new HashMap<>();
        out.put("players", free);
        Room r = me.invite == null ? null : rooms.get(me.invite);
        if (r != null && !r.started && r.left == null) {
            Person host = r.players.get(0);
            out.put("invite", Map.of("code", r.code, "name", host.name, "table", host.table));
        }
        return out;
    }

    /** Create a room; with "to" it also sends that person an invitation. */
    @PostMapping("/rooms")
    public synchronized ResponseEntity<?> create(
            @RequestHeader(value = "X-Customer-Token", required = false) String token,
            @RequestBody Map<String, Object> b) {
        Person me = person(token, b);
        Person to = null;
        if (b.get("to") != null) {
            to = people.values().stream().filter(p -> p.rest.equals(me.rest) && p.id.equals(b.get("to"))).findFirst()
                    .orElse(null);
            if (to == null)
                return fail("That player has left the game zone.");
        }
        Room r = new Room();
        r.rest = me.rest;
        r.code = code(5);
        r.used = now();
        r.size = to != null ? 2 : Math.max(2, Math.min(4, b.get("size") instanceof Number n ? n.intValue() : 2));
        r.players.add(me);
        rooms.put(r.code, r);
        if (to != null)
            to.invite = r.code;
        return ResponseEntity.ok(view(r, me));
    }

    @PostMapping("/rooms/{code}/join")
    public synchronized ResponseEntity<?> join(
            @RequestHeader(value = "X-Customer-Token", required = false) String token, @PathVariable String code,
            @RequestBody Map<String, Object> b) {
        Person me = person(token, b);
        Room r = rooms.get(code.toUpperCase());
        if (r == null || !r.rest.equals(me.rest) || r.left != null)
            return fail("No game with that code here.");
        if (!r.players.contains(me)) {
            if (r.started || r.players.size() >= r.size)
                return fail("That game is already full.");
            r.players.add(me);
        }
        me.invite = null;
        if (r.players.size() == r.size)
            r.started = true;
        r.used = now();
        return ResponseEntity.ok(view(r, me));
    }

    /**
     * Poll, and optionally push the board. Only the player whose turn it is may
     * change it.
     */
    @PostMapping("/rooms/{code}/sync")
    public synchronized ResponseEntity<?> sync(
            @RequestHeader(value = "X-Customer-Token", required = false) String token, @PathVariable String code,
            @RequestBody Map<String, Object> b) {
        Person me = person(token, b);
        Room r = rooms.get(code.toUpperCase());
        int seat = r == null ? -1 : r.players.indexOf(me);
        if (seat < 0)
            return fail("This game has ended.");
        r.used = now();
        if (Boolean.TRUE.equals(b.get("start")) && seat == 0 && r.players.size() > 1) {
            r.started = true;
            r.size = r.players.size();
        }
        if (r.started && b.get("state") instanceof Map<?, ?> s && s.get("seq") instanceof Number seq
                && seq.longValue() > r.seq) {
            int turn = r.state instanceof Map<?, ?> old && old.get("turn") instanceof Number t ? t.intValue() : 0;
            if (seat == turn) {
                r.state = s;
                r.seq = seq.longValue();
            }
        }
        if (r.started && r.left == null)
            for (Person p : r.players)
                if (now() - p.seen > 45000)
                    r.left = p.name;
        return ResponseEntity.ok(view(r, me));
    }

    /** Leave a game, or decline an invitation. */
    @PostMapping("/rooms/{code}/leave")
    public synchronized Map<String, Object> leave(
            @RequestHeader(value = "X-Customer-Token", required = false) String token, @PathVariable String code,
            @RequestBody Map<String, Object> b) {
        Person me = person(token, b);
        Room r = rooms.get(code.toUpperCase());
        if (r != null && r.rest.equals(me.rest) && (r.players.contains(me) || r.code.equals(me.invite)))
            r.left = me.name;
        me.invite = null;
        return Map.of("ok", true);
    }

    private Map<String, Object> view(Room r, Person me) {
        Map<String, Object> m = new HashMap<>();
        m.put("code", r.code);
        m.put("size", r.size);
        m.put("started", r.started);
        m.put("seat", r.players.indexOf(me));
        m.put("players", r.players.stream().map(p -> Map.of("name", p.name, "table", p.table)).toList());
        m.put("state", r.state);
        m.put("left", r.left);
        return m;
    }

    private void clean() {
        known.values().removeIf(k -> now() - k.at() > 30_000);
        people.values().removeIf(p -> now() - p.seen > 3_600_000);
        rooms.values().removeIf(r -> now() - r.used > 1_800_000);
    }

    private static ResponseEntity<?> fail(String message) {
        return ResponseEntity.badRequest().body(Map.of("message", message));
    }

    private static String text(Map<String, Object> b, String key, int max) {
        String s = String.valueOf(b.getOrDefault(key, ""));
        return s.length() > max ? s.substring(0, max) : s;
    }

    private String code(int n) {
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < n; i++)
            s.append("ABCDEFGHJKLMNPQRSTUVWXYZ23456789".charAt(random.nextInt(32)));
        return s.toString();
    }

    private static long now() {
        return System.currentTimeMillis();
    }
}
