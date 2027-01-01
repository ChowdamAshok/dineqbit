package com.dineqbit;

import com.dineqbit.App.Customer;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/**
 * Online 1v1 Ludo Race rooms. Kept in memory (cleared on restart); dice are
 * rolled on the server.
 */
@RestController
@RequestMapping("/api/rooms")
public class Rooms {
  static class Room {
    String code;
    Long rid;
    String[] names = new String[2];
    Long[] ids = new Long[2];
    int[] pos = new int[2];
    int turn = 0, winner = -1, dice = 0;
    String msg = "";
    long updated = System.currentTimeMillis();
  }

  final Map<String, Room> rooms = new ConcurrentHashMap<>();
  final CustRepo custs;
  final Random rnd = new Random();

  Rooms(CustRepo c) {
    custs = c;
  }

  ResponseStatusException bad(String m) {
    return new ResponseStatusException(HttpStatus.BAD_REQUEST, m);
  }

  Customer who(String t) {
    Customer c = (t == null || t.isBlank()) ? null : custs.findByToken(t);
    if (c == null)
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please log in to play online");
    return c;
  }

  int idx(Room r, Customer c) {
    return c.id.equals(r.ids[0]) ? 0 : c.id.equals(r.ids[1]) ? 1 : -1;
  }

  Room get(String code) {
    Room r = rooms.get(code.trim().toUpperCase());
    if (r == null)
      throw bad("Room not found - check the code");
    return r;
  }

  Map<String, Object> view(Room r, Customer c) {
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("code", r.code);
    m.put("names", Arrays.asList(r.names));
    m.put("pos", new int[] { r.pos[0], r.pos[1] });
    m.put("turn", r.turn);
    m.put("winner", r.winner);
    m.put("dice", r.dice);
    m.put("msg", r.msg);
    m.put("you", idx(r, c));
    return m;
  }

  @PostMapping
  Map<String, Object> create(@RequestHeader(value = "X-Customer-Token", required = false) String t) {
    Customer c = who(t);
    long cutoff = System.currentTimeMillis() - 2 * 3600_000L;
    rooms.values().removeIf(x -> x.updated < cutoff);
    Room r = new Room();
    String chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    do {
      StringBuilder sb = new StringBuilder();
      for (int i = 0; i < 4; i++)
        sb.append(chars.charAt(rnd.nextInt(chars.length())));
      r.code = sb.toString();
    } while (rooms.containsKey(r.code));
    r.rid = c.restaurantId;
    r.names[0] = c.name;
    r.ids[0] = c.id;
    r.msg = "Waiting for a friend to join";
    rooms.put(r.code, r);
    return view(r, c);
  }

  @PostMapping("/{code}/join")
  Map<String, Object> join(@RequestHeader(value = "X-Customer-Token", required = false) String t,
      @PathVariable String code) {
    Customer c = who(t);
    Room r = get(code);
    synchronized (r) {
      if (idx(r, c) < 0) {
        if (!c.restaurantId.equals(r.rid))
          throw bad("This room belongs to another restaurant");
        if (r.ids[1] != null)
          throw bad("This room is full");
        r.names[1] = c.name;
        r.ids[1] = c.id;
        r.msg = r.names[0] + "'s turn - roll the dice";
        r.updated = System.currentTimeMillis();
      }
      return view(r, c);
    }
  }

  @GetMapping("/{code}")
  Map<String, Object> poll(@RequestHeader(value = "X-Customer-Token", required = false) String t,
      @PathVariable String code) {
    Customer c = who(t);
    Room r = get(code);
    if (idx(r, c) < 0)
      throw bad("You are not in this room");
    return view(r, c);
  }

  @PostMapping("/{code}/roll")
  Map<String, Object> roll(@RequestHeader(value = "X-Customer-Token", required = false) String t,
      @PathVariable String code) {
    Customer c = who(t);
    Room r = get(code);
    synchronized (r) {
      int me = idx(r, c);
      if (me < 0)
        throw bad("You are not in this room");
      if (r.ids[1] == null)
        throw bad("Waiting for your friend to join");
      if (r.winner >= 0)
        throw bad("Game over");
      if (me != r.turn)
        throw bad("Not your turn");
      int d = 1 + rnd.nextInt(6), o = 1 - me;
      r.dice = d;
      r.pos[me] = Math.min(30, r.pos[me] + d);
      String msg = r.names[me] + " rolled " + d;
      if (r.pos[me] == r.pos[o] && r.pos[me] < 30) {
        r.pos[o] = 0;
        msg += " and sent " + r.names[o] + " back to start!";
      }
      if (r.pos[me] >= 30) {
        r.winner = me;
        msg = r.names[me] + " wins!";
      } else
        r.turn = o;
      r.msg = msg;
      r.updated = System.currentTimeMillis();
      return view(r, c);
    }
  }
}
