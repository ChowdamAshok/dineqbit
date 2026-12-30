package com.dineqbit;

import jakarta.persistence.*;
import jakarta.servlet.http.HttpServletRequest;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.config.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

@SpringBootApplication
@org.springframework.scheduling.annotation.EnableScheduling
public class App {
  public static void main(String[] a) {
    java.util.TimeZone.setDefault(java.util.TimeZone.getTimeZone("Asia/Kolkata"));
    SpringApplication.run(App.class, a);
  }

  /**
   * Creates (or refreshes) the platform-owner login from SUPER_EMAIL /
   * SUPER_PASSWORD in local.properties, and says what it did.
   */
  @Bean
  CommandLineRunner init(StaffRepo staff, @Value("${app.super-email:}") String em,
      @Value("${app.super-password:}") String pw, @Value("${app.jwt-secret}") String secret) {
    return x -> {
      if (secret.length() < 32 || secret.startsWith("dineqbit-dev-secret") || secret.startsWith("put-a-long")
          || secret.startsWith("change-this")) {
        if ("production".equalsIgnoreCase(System.getenv("APP_ENV")))
          throw new IllegalStateException("Set a strong JWT_SECRET");
        System.out.println(
            "WARNING: JWT_SECRET is a placeholder or too short - set your own random value of 32+ characters before going live.");
      }
      String email = em.trim().toLowerCase(), pass = pw.trim();
      if (email.isEmpty() || pass.isEmpty()) {
        System.out.println(
            "WARNING: SUPER_EMAIL / SUPER_PASSWORD are not set in local.properties - you cannot sign in to the Super Admin panel.");
        return;
      }
      StaffUser u = staff.findByEmail(email);
      if (u != null && !"SUPER".equals(u.role)) {
        System.out.println("WARNING: " + email + " already belongs to a " + u.role
            + " account, so no platform owner was created. Choose a different SUPER_EMAIL.");
        return;
      }
      if (u == null) {
        u = new StaffUser();
        u.email = email;
        u.name = "Platform owner";
        u.role = "SUPER";
      }
      u.pwHash = new BCryptPasswordEncoder().encode(pass);
      staff.save(u);
      System.out.println("Platform owner account ready: sign in to the Super Admin panel with " + email);
    };
  }

  // ---------- Every restaurant-owned row carries restaurantId: data is fully
  // separated per restaurant ----------
  @Entity
  @Table(name = "restaurants")
  public static class Restaurant {
    @Id
    @GeneratedValue
    public Long id;
    @Column(unique = true)
    public String code;
    @Column(unique = true)
    public String kitchenCode;
    public String name, upiId = "", address, phone, gstin;
    public int tableCount = 6;
    public boolean active = true;
    public Boolean verifyUpi;
    public Integer delayMinutes, loyaltyGoal;
    public Instant createdAt = Instant.now();
  }

  @Entity
  @Table(name = "menu_items")
  public static class MenuItem {
    @Id
    @GeneratedValue
    public Long id;
    public Long restaurantId;
    public String name, category, imageUrl, station, description;
    public double price;
    public boolean available = true;
    public Integer offerPercent, prepMinutes;
    public Boolean veg;
  }

  @Embeddable
  public static class Line {
    public Long menuItemId;
    public String name;
    public double price;
    public int qty;
    public String note, itemStatus;
    public Integer lid;
  }

  @Entity
  @Table(name = "orders")
  public static class Ord {
    @Id
    @GeneratedValue
    public Long id;
    public Long restaurantId;
    public int tableNo;
    public String status = "NEW";
    public double total;
    public boolean paid;
    public Long customerId;
    public Integer coinsEarned;
    public Integer coinsUsed;
    public Double discount;
    public Instant createdAt = Instant.now();
    public Instant readyAt, updatedAt = Instant.now();
    public String payMethod, payRef, note, cancelReason, cancelledBy, couponCode;
    public Instant preparingAt;
    public Double couponDiscount;
    public Boolean stampGiven;
    @Transient
    public Long freeItemId;
    @Column(unique = true)
    public String clientRef;
    @org.hibernate.annotations.BatchSize(size = 100)
    @ElementCollection(fetch = FetchType.EAGER)
    public List<Line> items = new ArrayList<>();
  }

  @Entity
  @Table(name = "customers")
  public static class Customer {
    @Id
    @GeneratedValue
    public Long id;
    public Long restaurantId;
    public String email;
    public String name, pwHash, token;
    public int coins;
    public Long lastGameMs = 0L;
    public String phone;
    public Integer stamps, freeStarters;
    public String lastStampDay;
    public Instant createdAt = Instant.now();
  }

  @Entity
  @Table(name = "staff_users")
  public static class StaffUser {
    @Id
    @GeneratedValue
    public Long id;
    @Column(unique = true)
    public String email;
    public String name, role, pwHash;
    public Long restaurantId;
    public Instant createdAt = Instant.now(), pwChangedAt;
  }

  @Entity(name = "Feedback")
  @Table(name = "feedback")
  public static class Feedback {
    @Id
    @GeneratedValue
    public Long id;
    public Long restaurantId, orderId, menuItemId, customerId;
    public String dishName, customerName, message, source = "CUSTOMER";
    public int rating;
    public boolean hidden, edited;
    public String reply;
    public Instant repliedAt;
    public Instant createdAt = Instant.now();
  }

  @Entity
  @Table(name = "promos")
  public static class Promo {
    @Id
    @GeneratedValue
    public Long id;
    public Long restaurantId;
    public String title, message, imageUrl, linkUrl;
    public boolean active = true;
    public Instant endsAt;
    public Instant createdAt = Instant.now();
  }

  @Entity
  @Table(name = "service_requests")
  public static class Req {
    @Id
    @GeneratedValue
    public Long id;
    public Long restaurantId;
    public int tableNo;
    public String type;
    public boolean done;
    public Long orderId;
    public Instant createdAt = Instant.now();
  }

  @RestController
  @RequestMapping("/api")
  public static class Api {
    final MenuRepo menu;
    final OrdRepo orders;
    final CustRepo custs;
    final StaffRepo staff;
    final ReqRepo reqs;
    final RestRepo rests;
    final PromoRepo promoRepo;
    final FeedbackRepo fbs;
    final PlanService plans;
    final TenantViews tv;
    final Platform pf;
    final Coupons cps;
    final CouponRepo couponRepo;
    final RefundRepo refundRepo;
    final Map<String, Cached<Restaurant>> byCode = new ConcurrentHashMap<>();
    final Map<Long, Cached<Restaurant>> byId = new ConcurrentHashMap<>();
    final Map<Long, Cached<List<MenuItem>>> menuCache = new ConcurrentHashMap<>();
    final Map<Long, Cached<StaffUser>> staffCache = new ConcurrentHashMap<>();
    final Map<Long, Cached<Map<Long, Map<String, Object>>>> fbCache = new ConcurrentHashMap<>();
    final Map<Long, List<SseEmitter>> streams = new ConcurrentHashMap<>();
    @Value("${app.jwt-secret}")
    String jwtSecret;
    final BCryptPasswordEncoder enc = new BCryptPasswordEncoder();
    final Object lock = new Object();
    final java.security.SecureRandom rnd = new java.security.SecureRandom();

    Api(MenuRepo m, OrdRepo o, CustRepo c, StaffRepo f, ReqRepo q, RestRepo s, PromoRepo pr, FeedbackRepo fb,
        PlanService pl, TenantViews tv, Platform p, Coupons cp, CouponRepo cr, RefundRepo rr) {
      menu = m;
      orders = o;
      custs = c;
      staff = f;
      reqs = q;
      rests = s;
      promoRepo = pr;
      fbs = fb;
      plans = pl;
      this.tv = tv;
      pf = p;
      cps = cp;
      couponRepo = cr;
      refundRepo = rr;
    }

    ResponseStatusException bad(String m) {
      return new ResponseStatusException(HttpStatus.BAD_REQUEST, m);
    }

    ResponseStatusException deny(String m) {
      return new ResponseStatusException(HttpStatus.FORBIDDEN, m);
    }

    static Instant monthStart() {
      return LocalDate.now().withDayOfMonth(1).atStartOfDay(ZoneId.systemDefault()).toInstant();
    }

    HttpServletRequest httpReq() {
      return ((ServletRequestAttributes) RequestContextHolder.currentRequestAttributes()).getRequest();
    }

    // ---------- speed: short-lived caches + instant push to open screens
    // ----------
    static class Cached<T> {
      final T v;
      final long exp;

      Cached(T v, long ttlMs) {
        this.v = v;
        this.exp = System.currentTimeMillis() + ttlMs;
      }
    }

    Restaurant restById(Long id) {
      Cached<Restaurant> c = byId.get(id);
      if (c != null && c.exp > System.currentTimeMillis())
        return c.v;
      Restaurant r = rests.findById(id).orElseThrow(() -> bad("Restaurant not found"));
      byId.put(id, new Cached<>(r, 20_000));
      return r;
    }

    Restaurant restByCode(String code) {
      Cached<Restaurant> c = byCode.get(code);
      if (c != null && c.exp > System.currentTimeMillis())
        return c.v;
      Restaurant r = rests.findByCode(code);
      if (r != null)
        byCode.put(code, new Cached<>(r, 20_000));
      return r;
    }

    Restaurant saveRest(Restaurant r) {
      Restaurant x = rests.save(r);
      byId.clear();
      byCode.clear();
      return x;
    }

    /**
     * Tells every open screen of this restaurant (kitchen, admin, customers) that
     * something changed, so they refresh at once.
     */
    void ping(Long rid, String what) {
      List<SseEmitter> l = streams.get(rid);
      if (l == null)
        return;
      for (SseEmitter em : l) {
        try {
          em.send(SseEmitter.event().name("changed").data(what));
        } catch (Exception e) {
          l.remove(em);
        }
      }
    }

    @GetMapping("/health")
    Map<String, Object> health() {
      return Map.of("ok", true);
    }

    @GetMapping(value = "/stream", produces = "text/event-stream")
    SseEmitter stream(@RequestParam String r) {
      Restaurant rs = restByCode(r.trim().toUpperCase());
      if (rs == null || !rs.active)
        throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown restaurant");
      SseEmitter em = new SseEmitter(30 * 60_000L);
      List<SseEmitter> l = streams.computeIfAbsent(rs.id, k -> new CopyOnWriteArrayList<>());
      l.add(em);
      Runnable drop = () -> l.remove(em);
      em.onCompletion(drop);
      em.onTimeout(drop);
      em.onError(e -> drop.run());
      try {
        em.send(SseEmitter.event().name("hello").data("ok"));
      } catch (Exception e) {
        drop.run();
      }
      return em;
    }

    // ---------- who is calling, and for which restaurant ----------
    StaffUser staffUser(String h) {
      String t = (h != null && h.startsWith("Bearer ")) ? h.substring(7) : null;
      Map<String, Object> c = Jwt.verify(jwtSecret, t);
      if (c == null)
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session expired - please log in again");
      Long sid = Long.parseLong((String) c.get("sub"));
      Cached<StaffUser> cs = staffCache.get(sid);
      StaffUser u;
      if (cs != null && cs.exp > System.currentTimeMillis())
        u = cs.v;
      else {
        u = staff.findById(sid)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account no longer exists"));
        staffCache.put(sid, new Cached<>(u, 15_000));
      }
      long iat = c.get("iat") instanceof Number n ? n.longValue() : 0;
      if (u.pwChangedAt != null && iat < u.pwChangedAt.getEpochSecond())
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Your password was changed - please log in again");
      return u;
    }

    Restaurant activeOf(Long id) {
      Restaurant r = restById(id);
      if (!r.active)
        throw deny("This restaurant is currently disabled");
      return r;
    }

    StaffUser auth(String h, boolean adminOnly) {
      StaffUser u = staffUser(h);
      if (u.restaurantId == null)
        throw deny("Please use a restaurant account for this");
      if (adminOnly && !"ADMIN".equals(u.role))
        throw deny("Admin access required");
      activeOf(u.restaurantId);
      return u;
    }

    StaffUser sup(String h) {
      StaffUser u = staffUser(h);
      if (!"SUPER".equals(u.role))
        throw deny("Platform owner access required");
      return u;
    }

    /**
     * Staff calls use their own restaurant; customer calls use the X-Restaurant
     * code from the QR link.
     */
    Restaurant rest() {
      HttpServletRequest q = httpReq();
      String a = q.getHeader("Authorization"), rc = q.getHeader("X-Restaurant");
      if (a != null && a.startsWith("Bearer ")) {
        StaffUser u = staffUser(a);
        if (u.restaurantId != null)
          return activeOf(u.restaurantId);
      }
      if (rc != null && !rc.isBlank()) {
        Restaurant r = restByCode(rc.trim().toUpperCase());
        if (r == null)
          throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown restaurant - please scan the QR code again");
        if (!r.active)
          throw deny("This restaurant is currently disabled");
        return r;
      }
      throw bad("Restaurant not specified - please scan the QR code");
    }

    Customer who(String t) {
      Customer c = (t == null || t.isBlank()) ? null : custs.findByToken(t);
      if (c == null)
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please log in");
      if (!c.restaurantId.equals(rest().id))
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please log in again for this restaurant");
      return c;
    }

    Ord one(Long id) {
      Ord o = orders.findById(id).orElseThrow(() -> bad("Not found"));
      if (!o.restaurantId.equals(rest().id))
        throw bad("Not found");
      return o;
    }

    String randCode(int n, java.util.function.Predicate<String> taken) {
      String ch = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      String c;
      do {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < n; i++)
          sb.append(ch.charAt(rnd.nextInt(ch.length())));
        c = sb.toString();
      } while (taken.test(c));
      return c;
    }

    // ---------- menu ----------
    List<MenuItem> menuOf(Long rid) {
      Cached<List<MenuItem>> c = menuCache.get(rid);
      if (c != null && c.exp > System.currentTimeMillis())
        return c.v;
      List<MenuItem> l = menu.findByRestaurantId(rid);
      menuCache.put(rid, new Cached<>(l, 10_000));
      return l;
    }

    @GetMapping("/menu")
    List<MenuItem> menu() {
      return menuOf(rest().id);
    }

    @PostMapping("/menu")
    MenuItem save(@RequestHeader(value = "Authorization", required = false) String k, @RequestBody MenuItem i) {
      StaffUser u = auth(k, true);
      if (i.name == null || i.name.isBlank() || i.price < 0)
        throw bad("Enter a dish name and a valid price");
      i.name = clean(i.name, 80);
      i.description = clean(i.description, 200);
      i.station = clean(i.station, 30);
      if (i.prepMinutes != null && (i.prepMinutes < 1 || i.prepMinutes > 180))
        i.prepMinutes = null;
      if (i.station != null)
        plans.need(u.restaurantId, "multi_kitchen");
      if (i.id != null) {
        MenuItem ex = menu.findById(i.id).orElse(null);
        if (ex != null && !ex.restaurantId.equals(u.restaurantId))
          throw deny("Not your menu item");
      } else {
        int lim = plans.eff(u.restaurantId).plan().maxMenu();
        if (lim > 0 && menu.countByRestaurantId(u.restaurantId) >= lim)
          throw deny("Your plan allows up to " + lim + " dishes. Upgrade to add more.");
      }
      i.restaurantId = u.restaurantId;
      MenuItem sv = menu.save(i);
      menuCache.remove(u.restaurantId);
      return sv;
    }

    @DeleteMapping("/menu/{id}")
    void del(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id) {
      StaffUser u = auth(k, true);
      MenuItem ex = menu.findById(id).orElse(null);
      if (ex == null)
        return;
      if (!ex.restaurantId.equals(u.restaurantId))
        throw deny("Not your menu item");
      menu.deleteById(id);
      menuCache.remove(u.restaurantId);
    }

    // ---------- orders ----------
    @PostMapping("/orders")
    Ord place(@RequestBody Ord in, @RequestHeader(value = "X-Customer-Token", required = false) String ct) {
      Restaurant r = rest();
      if (in.clientRef != null) {
        Ord e = orders.findByClientRef(in.clientRef);
        if (e != null && e.restaurantId.equals(r.id))
          return e;
      } // double-tap safe
      if (in.tableNo < 1 || in.tableNo > r.tableCount)
        throw bad("Table " + in.tableNo + " does not exist. Please scan the QR code on your table.");
      if (in.items == null || in.items.isEmpty() || in.items.size() > 40)
        throw bad("Add between 1 and 40 items");
      int cap = plans.eff(r.id).plan().maxOrdersMonth();
      if (cap > 0 && orders.countByRestaurantIdAndCreatedAtAfter(r.id, monthStart()) >= cap)
        throw deny("This restaurant has reached its monthly online-order limit. Please order at the counter.");
      Ord o = new Ord();
      o.restaurantId = r.id;
      o.tableNo = in.tableNo;
      o.clientRef = in.clientRef;
      o.note = clean(in.note, 200);
      Map<Long, MenuItem> menuIds = new HashMap<>();
      for (MenuItem mi : menuOf(r.id))
        menuIds.put(mi.id, mi);
      List<Line> built = new ArrayList<>();
      for (Line l : in.items) {
        MenuItem m = menuIds.get(l.menuItemId);
        if (m == null)
          throw bad("Unknown item");
        if (!m.available || l.qty < 1 || l.qty > 50)
          throw bad(m.name + " is unavailable or the quantity is invalid");
        double eff = (m.offerPercent == null || m.offerPercent <= 0) ? m.price
            : Math.round(m.price * (100 - Math.min(90, m.offerPercent)) / 100.0);
        Line x = new Line();
        x.menuItemId = m.id;
        x.name = m.name;
        x.price = eff;
        x.qty = l.qty;
        x.note = clean(l.note, 120);
        x.itemStatus = "PENDING";
        built.add(x);
      }
      if (built.isEmpty())
        throw bad("Cart is empty");
      int used = 0;
      /* coins removed */ String code = in.couponCode == null ? "" : in.couponCode.trim();
      synchronized (lock) {
        Customer cu = (ct == null || ct.isBlank()) ? null : custs.findByToken(ct);
        if (cu != null && !cu.restaurantId.equals(r.id))
          cu = null;
        if (in.freeItemId != null) { // loyalty reward: one starter on the house
          if (cu == null)
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please log in to claim your free starter");
          if (cu.freeStarters == null || cu.freeStarters < 1)
            throw bad("You don't have a free starter to claim yet");
          Line t = null;
          for (Line x : built)
            if (in.freeItemId.equals(x.menuItemId)) {
              t = x;
              break;
            }
          if (t == null)
            throw bad("Add that starter to your cart first");
          String cat = menuIds.get(t.menuItemId).category;
          if (cat == null || !cat.toLowerCase().contains("starter"))
            throw bad("The free reward works on starters only");
          if (t.qty > 1) {
            Line f = new Line();
            f.menuItemId = t.menuItemId;
            f.name = t.name + " (free reward)";
            f.price = 0;
            f.qty = 1;
            f.note = t.note;
            f.itemStatus = "PENDING";
            t.qty--;
            built.add(built.indexOf(t) + 1, f);
          } else {
            t.price = 0;
            t.name = t.name + " (free reward)";
          }
          cu.freeStarters--;
        }
        int n = 1;
        double sub = 0;
        for (Line x : built) {
          x.lid = n++;
          sub += x.price * x.qty;
        }
        double total = sub + Math.round(sub * 0.05); // 5% GST on the food
        M.Coupon cp = null;
        if (!code.isEmpty()) {
          Coupons.Hit h = cps.check(r.id, code, sub, cu);
          cp = h.coupon();
          cp.usedCount = (cp.usedCount == null ? 0 : cp.usedCount) + 1;
          o.couponCode = cp.code;
          o.couponDiscount = h.discount();
          o.discount = h.discount();
          total -= h.discount();
        }
        if (used != 0) { // optional: 100 coins = Rs.10 off
          if (cu == null)
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please log in to use coins");
          if (used < 100 || used % 100 != 0)
            throw bad("Use coins in multiples of 100");
          if (used > cu.coins)
            throw bad("You only have " + cu.coins + " coins");
          double disc = used / 10.0;
          if (disc > total)
            throw bad("Those coins are worth more than this bill - use fewer");
          o.coinsUsed = used;
          o.discount = (o.discount == null ? 0 : o.discount) + disc;
          total -= disc;
        }
        o.items.addAll(built);
        o.total = total;
        if ("UPI".equals(in.payMethod) && o.total > 0) {
          String ref = in.payRef == null ? "" : in.payRef.trim();
          if (!ref.matches("\\d{12}"))
            throw bad("Enter the 12-digit UPI reference (UTR) from your payment app");
          if (orders.existsByPayRef(ref))
            throw bad("This UPI reference was already used");
          o.payMethod = "UPI";
          o.payRef = ref;
          o.paid = false;
        } // staff confirm the money, then mark paid
        else if (o.total <= 0) {
          o.payMethod = "COINS";
          o.paid = true;
        } else
          o.payMethod = "CASH";
        if (cu != null) {
          o.customerId = cu.id;
        }
        if (cp != null)
          couponRepo.save(cp);
        if (cu != null)
          custs.save(cu);
        Ord saved = orders.save(o);
        ping(r.id, "order");
        return saved;
      }
    }

    /**
     * One call returns all of the customer's orders (looked up by their private
     * order references) plus queue position.
     */
    @GetMapping("/orders/track")
    List<Map<String, Object>> track(@RequestParam List<String> refs) {
      Restaurant r = rest();
      if (refs.size() > 30)
        throw bad("Too many orders");
      List<Ord> mine = orders.findByClientRefIn(refs).stream().filter(o -> o.restaurantId.equals(r.id))
          .sorted((a, b) -> Long.compare(b.id, a.id)).toList();
      List<String> waitingStates = List.of("NEW", "ACCEPTED", "PREPARING");
      List<Ord> waiting = orders.findByRestaurantIdAndStatusIn(r.id, waitingStates);
      Map<Long, List<Long>> reviewed = new HashMap<>();
      if (!mine.isEmpty())
        for (Feedback f : fbs.findByOrderIdIn(mine.stream().map(x -> x.id).toList()))
          reviewed.computeIfAbsent(f.orderId, k -> new ArrayList<>()).add(f.menuItemId);
      Map<Long, M.Refund> rfs = new HashMap<>();
      if (!mine.isEmpty())
        for (M.Refund x : refundRepo.findByOrderIdIn(mine.stream().map(z -> z.id).toList()))
          rfs.put(x.orderId, x);
      return mine.stream().map(o -> {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("order", o);
        M.Refund rr = rfs.get(o.id);
        if (rr != null)
          m.put("refund", Map.of("status", rr.status, "amount", rr.amount));
        m.put("reviewed", reviewed.getOrDefault(o.id, List.of()));
        m.put("ahead", waitingStates.contains(o.status) ? waiting.stream().filter(w -> w.id < o.id).count() : -1L);
        return m;
      }).toList();
    }

    @GetMapping("/orders")
    List<Ord> all(@RequestHeader(value = "Authorization", required = false) String k,
        @RequestParam(defaultValue = "2") int days) {
      StaffUser u = auth(k, false);
      int max = plans.has(u.restaurantId, "reports_advanced") ? 400 : 30;
      int d = Math.max(1, Math.min(max, days));
      return orders.findByRestaurantIdAndCreatedAtAfter(u.restaurantId, Instant.now().minusSeconds(d * 86400L),
          org.springframework.data.domain.PageRequest.of(0, 4000,
              org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "id")));
    }

    static final List<String> LIVE = List.of("NEW", "ACCEPTED", "PREPARING", "READY");

    /**
     * Moves an order to a new status and runs everything that should follow: item
     * states, timestamps, loyalty stamps, cancellation clean-up.
     */
    Ord applyStatus(Ord o, String status, String role, String reason) {
      if (o.status.equals(status))
        return o;
      Instant now = Instant.now();
      String prev = o.status;
      o.status = status;
      o.updatedAt = now;
      switch (status) {
        case "PREPARING":
          if (o.preparingAt == null)
            o.preparingAt = now;
          for (Line l : o.items)
            if (l.itemStatus == null || "PENDING".equals(l.itemStatus))
              l.itemStatus = "PREPARING";
          break;
        case "READY":
          if (o.readyAt == null)
            o.readyAt = now;
          for (Line l : o.items)
            if (!"SERVED".equals(l.itemStatus))
              l.itemStatus = "DONE";
          break;
        case "SERVED":
          if (o.readyAt == null)
            o.readyAt = now;
          for (Line l : o.items)
            l.itemStatus = "SERVED";
          awardStamp(o);
          break;
        case "CANCELLED":
          o.cancelledBy = role;
          o.cancelReason = reason == null ? "Cancelled" : reason;
          cancelEffects(o);
          break;
        default:
          break;
      }
      return o;
    }

    void awardStamp(Ord o) {
      synchronized (lock) {
        if (o.customerId == null || Boolean.TRUE.equals(o.stampGiven))
          return;
        Restaurant r = restById(o.restaurantId);
        int goal = r.loyaltyGoal == null ? 6 : r.loyaltyGoal;
        if (goal <= 0 || !plans.has(r.id, "loyalty"))
          return;
        Customer c = custs.findById(o.customerId).orElse(null);
        if (c == null)
          return;
        String today = java.time.LocalDate.now().toString();
        if (today.equals(c.lastStampDay))
          return;
        boolean kept = java.time.LocalDate.now().minusDays(1).toString().equals(c.lastStampDay);
        c.lastStampDay = today;
        int st = (kept && c.stamps != null ? c.stamps : 0) + 1;
        if (st >= goal) {
          st -= goal;
          c.freeStarters = (c.freeStarters == null ? 0 : c.freeStarters) + 1;
        }
        c.stamps = st;
        custs.save(c);
        o.stampGiven = true;
      }
    }

    void cancelEffects(Ord o) {
      synchronized (lock) {
        if (o.couponCode != null) {
          M.Coupon c = couponRepo.findByRestaurantIdAndCodeIgnoreCase(o.restaurantId, o.couponCode);
          if (c != null && c.usedCount != null && c.usedCount > 0) {
            c.usedCount--;
            couponRepo.save(c);
          }
        }
        if (o.customerId != null) {
          Customer c = custs.findById(o.customerId).orElse(null);
          if (c != null) {
            c.coins = Math.max(0,
                c.coins + (o.coinsUsed == null ? 0 : o.coinsUsed) - (o.coinsEarned == null ? 0 : o.coinsEarned));
            custs.save(c);
          }
        }
        if (o.paid && o.total > 0 && plans.has(o.restaurantId, "refunds")) {
          M.Refund rf = new M.Refund();
          rf.restaurantId = o.restaurantId;
          rf.orderId = o.id;
          rf.amount = o.total;
          rf.reason = "Order cancelled";
          rf.requestedBy = "SYSTEM";
          refundRepo.save(rf);
        }
      }
    }

    @PatchMapping("/orders/{id}/status")
    Ord status(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id,
        @RequestParam String status, @RequestParam(required = false) String reason) {
      StaffUser u = auth(k, false);
      if (!List.of("NEW", "ACCEPTED", "PREPARING", "READY", "SERVED", "CANCELLED").contains(status))
        throw bad("Bad status");
      Ord o = one(id);
      if ("CANCELLED".equals(o.status) && !"CANCELLED".equals(status))
        throw bad("A cancelled order can't be reopened - ask the guest to order again");
      Ord sv = orders.save(applyStatus(o, status, u.role, clean(reason, 160)));
      ping(o.restaurantId, "order");
      return sv;
    }

    /**
     * Kitchen marks one dish of an order: PENDING -> PREPARING -> DONE. The order
     * follows automatically.
     */
    @PatchMapping("/orders/{id}/items/{lid}")
    Ord itemStatus(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id,
        @PathVariable int lid, @RequestParam String status) {
      auth(k, false);
      if (!List.of("PENDING", "PREPARING", "DONE", "SERVED").contains(status))
        throw bad("Bad status");
      Ord o = one(id);
      if (!LIVE.contains(o.status))
        throw bad("This order is no longer in the kitchen queue");
      Line t = null;
      for (Line l : o.items)
        if (l.lid != null && l.lid == lid) {
          t = l;
          break;
        }
      if (t == null && lid >= 1 && lid <= o.items.size() && o.items.get(lid - 1).lid == null)
        t = o.items.get(lid - 1);
      if (t == null)
        throw bad("Item not found");
      t.itemStatus = status;
      Instant now = Instant.now();
      o.updatedAt = now;
      boolean allServed = o.items.stream().allMatch(l -> "SERVED".equals(l.itemStatus)),
          allReady = o.items.stream().allMatch(l -> "DONE".equals(l.itemStatus) || "SERVED".equals(l.itemStatus)),
          any = o.items.stream().anyMatch(l -> l.itemStatus != null && !"PENDING".equals(l.itemStatus));
      if (allServed)
        applyStatus(o, "SERVED", null, null); // every dish served -> order served
      else if (allReady) {
        o.status = "READY";
        if (o.readyAt == null)
          o.readyAt = now;
      } // everything cooked, some still to serve
      else {
        if ("READY".equals(o.status)) {
          o.status = "PREPARING";
          o.readyAt = null;
        }
        if (any && ("NEW".equals(o.status) || "ACCEPTED".equals(o.status))) {
          o.status = "PREPARING";
          if (o.preparingAt == null)
            o.preparingAt = now;
        }
      }
      Ord sv = orders.save(o);
      ping(o.restaurantId, "order");
      return sv;
    }

    /** A guest can cancel their own order until the kitchen accepts it. */
    @PostMapping("/orders/cancel")
    Ord cancelMine(@RequestBody Map<String, String> b) {
      Restaurant r = rest();
      Ord o = b.get("ref") == null ? null : orders.findByClientRef(b.get("ref"));
      if (o == null || !o.restaurantId.equals(r.id))
        throw bad("Order not found");
      if (!"NEW".equals(o.status))
        throw bad("The kitchen has already accepted this order - please ask your waiter for help");
      Ord sv = orders.save(applyStatus(o, "CANCELLED", "CUSTOMER", "Cancelled by the guest"));
      ping(r.id, "order");
      return sv;
    }

    final Map<Long, Cached<Map<String, Object>>> prepCache = new java.util.concurrent.ConcurrentHashMap<>();

    /** Average time from order to ready, from the last few days of real orders. */
    @GetMapping("/prep-time")
    Map<String, Object> prepTime() {
      Restaurant r = rest();
      Cached<Map<String, Object>> c = prepCache.get(r.id);
      if (c != null && c.exp > System.currentTimeMillis())
        return c.v;
      Instant since = Instant.now().minusSeconds(7 * 86400L);
      double sum = 0;
      int n = 0;
      for (Ord o : orders.findTop40ByRestaurantIdAndReadyAtNotNullOrderByIdDesc(r.id)) {
        if (o.readyAt == null || o.createdAt.isBefore(since) || "CANCELLED".equals(o.status))
          continue;
        double mins = (o.readyAt.toEpochMilli() - o.createdAt.toEpochMilli()) / 60000.0;
        if (mins > 0 && mins < 180) {
          sum += mins;
          n++;
        }
      }
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("avgMinutes", n >= 3 ? Math.max(1, (int) Math.round(sum / n)) : null);
      m.put("samples", n);
      m.put("queue", orders.findByRestaurantIdAndStatusIn(r.id, List.of("NEW", "ACCEPTED", "PREPARING")).size());
      prepCache.put(r.id, new Cached<>(m, 30_000));
      return m;
    }

    @PatchMapping("/orders/{id}/paid")
    Ord paid(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id,
        @RequestParam(defaultValue = "true") boolean value) {
      auth(k, true);
      Ord o = one(id);
      o.paid = value;
      Ord sv = orders.save(o);
      ping(o.restaurantId, "order");
      return sv;
    }

    // ---------- restaurant settings (admin) ----------
    @GetMapping("/config")
    Map<String, Object> config() {
      Restaurant r = rest();
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("name", r.name);
      m.put("upi", r.upiId == null ? "" : r.upiId);
      m.put("address", r.address == null ? "" : r.address);
      m.put("phone", r.phone == null ? "" : r.phone);
      m.put("loyaltyGoal", plans.has(r.id, "loyalty") ? (r.loyaltyGoal == null ? 6 : r.loyaltyGoal) : 0);
      m.put("coupons", plans.has(r.id, "coupons"));
      m.put("reservations", plans.has(r.id, "reservations"));
      return m;
    }

    @GetMapping("/tables")
    Map<String, Integer> tableCount() {
      return Map.of("count", rest().tableCount);
    }

    @GetMapping("/restaurant")
    Map<String, Object> myRestaurant(@RequestHeader(value = "Authorization", required = false) String k) {
      StaffUser u = auth(k, false);
      Restaurant r = activeOf(u.restaurantId);
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("name", r.name);
      m.put("code", r.code);
      m.put("upi", r.upiId == null ? "" : r.upiId);
      m.put("tables", r.tableCount);
      m.put("verifyUpi", Boolean.TRUE.equals(r.verifyUpi));
      m.put("address", r.address == null ? "" : r.address);
      m.put("phone", r.phone == null ? "" : r.phone);
      m.put("gstin", r.gstin == null ? "" : r.gstin);
      m.put("delayMinutes", r.delayMinutes == null ? 15 : r.delayMinutes);
      m.put("loyaltyGoal", r.loyaltyGoal == null ? 6 : r.loyaltyGoal);
      if ("ADMIN".equals(u.role))
        m.put("kitchenCode", r.kitchenCode);
      return m;
    }

    @PutMapping("/tables")
    Map<String, Integer> setTables(@RequestHeader(value = "Authorization", required = false) String k,
        @RequestBody Map<String, Integer> b) {
      StaffUser u = auth(k, true);
      Restaurant r = activeOf(u.restaurantId);
      int want = b.getOrDefault("count", 6), cap = Math.min(50, plans.eff(r.id).plan().maxTables());
      if (want > cap)
        throw deny("Your plan allows up to " + cap + " tables. Upgrade to add more.");
      int n = Math.max(1, Math.min(50, want));
      r.tableCount = n;
      saveRest(r);
      return Map.of("count", n);
    }

    @PutMapping("/config")
    Map<String, Object> setConfig(@RequestHeader(value = "Authorization", required = false) String k,
        @RequestBody Map<String, String> b) {
      StaffUser u = auth(k, true);
      Restaurant r = activeOf(u.restaurantId);
      String nm = b.getOrDefault("name", "").trim(), up = b.getOrDefault("upi", "").trim();
      if (!up.isEmpty() && !up.matches("[\\w.\\-]{2,}@[\\w.\\-]{2,}"))
        throw bad("Enter a valid UPI ID like name@bank");
      if (!up.equals(r.upiId == null ? "" : r.upiId)) { // changing where money goes needs the admin password again
        if (!enc.matches(b.getOrDefault("password", ""), u.pwHash))
          throw deny("Enter your admin password to change the UPI ID");
        r.upiId = up;
      }
      if (!nm.isEmpty())
        r.name = nm;
      if (b.containsKey("verifyUpi"))
        r.verifyUpi = Boolean.parseBoolean(b.get("verifyUpi"));
      if (b.containsKey("address"))
        r.address = clean(b.get("address"), 160);
      if (b.containsKey("phone"))
        r.phone = clean(b.get("phone"), 20);
      if (b.containsKey("gstin")) {
        String g = b.get("gstin") == null ? "" : b.get("gstin").trim().toUpperCase();
        if (!g.isEmpty() && !g.matches("[0-9A-Z]{15}"))
          throw bad("GSTIN must be 15 letters and numbers");
        r.gstin = g.isEmpty() ? null : g;
      }
      try {
        if (b.containsKey("delayMinutes"))
          r.delayMinutes = Math.max(3, Math.min(120, Integer.parseInt(b.get("delayMinutes").trim())));
        if (b.containsKey("loyaltyGoal"))
          r.loyaltyGoal = Math.max(0, Math.min(20, Integer.parseInt(b.get("loyaltyGoal").trim())));
      } catch (NumberFormatException e) {
        throw bad("Enter whole numbers for minutes and visits");
      }
      saveRest(r);
      return Map.of("name", r.name, "upi", r.upiId, "verifyUpi", Boolean.TRUE.equals(r.verifyUpi));
    }

    @PostMapping("/restaurant/kitchen-code")
    Map<String, String> newKitchenCode(@RequestHeader(value = "Authorization", required = false) String k) {
      StaffUser u = auth(k, true);
      Restaurant r = activeOf(u.restaurantId);
      r.kitchenCode = randCode(8, rests::existsByKitchenCode);
      saveRest(r);
      return Map.of("kitchenCode", r.kitchenCode);
    }

    // ---------- customers (accounts and coins are separate for every restaurant)
    // ----------
    Map<String, Object> view(Customer c) {
      Restaurant r = restById(c.restaurantId);
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("name", c.name);
      m.put("email", c.email);
      m.put("coins", c.coins);
      m.put("token", c.token);
      m.put("phone", c.phone == null ? "" : c.phone);
      m.put("stamps", c.stamps == null || c.lastStampDay == null
          || c.lastStampDay.compareTo(java.time.LocalDate.now().minusDays(1).toString()) < 0 ? 0 : c.stamps);
      m.put("freeStarters", c.freeStarters == null ? 0 : c.freeStarters);
      m.put("goal", plans.has(r.id, "loyalty") ? (r.loyaltyGoal == null ? 6 : r.loyaltyGoal) : 0);
      return m;
    }

    @PostMapping("/customers/signup")
    Map<String, Object> signup(@RequestBody Map<String, String> b) {
      Restaurant r = rest();
      String em = b.getOrDefault("email", "").trim().toLowerCase(), pw = b.getOrDefault("password", "");
      if (!em.contains("@") || pw.length() < 8)
        throw bad("Enter a valid email and a password of 8+ characters");
      if (custs.findByRestaurantIdAndEmail(r.id, em) != null)
        throw bad("Email already registered - please log in");
      Customer c = new Customer();
      c.restaurantId = r.id;
      c.email = em;
      c.name = b.getOrDefault("name", "").isBlank() ? em.split("@")[0] : b.get("name").trim();
      c.pwHash = enc.encode(pw);
      c.token = UUID.randomUUID().toString();
      return view(custs.save(c));
    }

    @PutMapping("/customers/me")
    Map<String, Object> updateMe(@RequestHeader(value = "X-Customer-Token", required = false) String t,
        @RequestBody Map<String, String> b) {
      Customer c = who(t);
      String nm = clean(b.get("name"), 60);
      if (nm == null)
        throw bad("Please enter your name");
      c.name = nm;
      if (b.containsKey("phone")) {
        String ph = b.get("phone") == null ? "" : b.get("phone").replaceAll("[^0-9+]", "");
        if (!ph.isEmpty() && (ph.length() < 7 || ph.length() > 15))
          throw bad("Enter a valid phone number");
        c.phone = ph.isEmpty() ? null : ph;
      }
      return view(custs.save(c));
    }

    @PostMapping("/customers/me/password")
    Map<String, Object> changeMyPassword(@RequestHeader(value = "X-Customer-Token", required = false) String t,
        @RequestBody Map<String, String> b) {
      Customer c = who(t);
      String lk = "cp|" + c.id;
      pf.checkLock(lk);
      String pw = b.getOrDefault("password", "");
      if (!enc.matches(b.getOrDefault("current", ""), c.pwHash)) {
        pf.failed(lk);
        throw bad("Your current password is not correct");
      }
      if (pw.length() < 8)
        throw bad("Choose a new password of 8 or more characters");
      pf.ok(lk);
      c.pwHash = enc.encode(pw);
      c.token = UUID.randomUUID().toString();
      return view(custs.save(c));
    }

    @PostMapping("/customers/login")
    Map<String, Object> login(@RequestBody Map<String, String> b) {
      String em = b.getOrDefault("email", "").trim().toLowerCase(), lk = "c|" + pf.lockKey(em);
      pf.checkLock(lk);
      Customer c = custs.findByRestaurantIdAndEmail(rest().id, em);
      if (c == null || !enc.matches(b.getOrDefault("password", ""), c.pwHash)) {
        pf.failed(lk);
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Wrong email or password");
      }
      pf.ok(lk);
      c.token = UUID.randomUUID().toString();
      return view(custs.save(c));
    }

    @GetMapping("/customers/me")
    Map<String, Object> me(@RequestHeader(value = "X-Customer-Token", required = false) String t) {
      return view(who(t));
    }

    @PostMapping("/orders/{id}/claim")
    Map<String, Object> claim(@RequestHeader(value = "X-Customer-Token", required = false) String t,
        @PathVariable Long id, @RequestBody(required = false) Map<String, String> b) {
      Customer c = who(t);
      Ord o = one(id);
      if (o.customerId == null && (o.clientRef == null || b == null || !o.clientRef.equals(b.get("ref"))))
        throw bad("This order can only be claimed from the phone that placed it");
      if (o.customerId == null) {
        if (o.createdAt.isBefore(Instant.now().minusSeconds(1200)))
          throw bad("Order is too old to claim coins");
        o.customerId = c.id;
        orders.save(o);
        custs.save(c);
        if ("SERVED".equals(o.status)) {
          awardStamp(o);
          orders.save(o);
          c = custs.findById(c.id).orElse(c);
        }
      } // 1 coin per Rs.10
      return view(c);
    }

    @PostMapping("/games/score")
    Map<String, Object> score(@RequestHeader(value = "X-Customer-Token", required = false) String t,
        @RequestBody Map<String, Object> b) {
      Customer c = who(t);
      Ord last = orders.findFirstByCustomerIdOrderByIdDesc(c.id);
      if (last == null || last.createdAt.isBefore(Instant.now().minusSeconds(1200)))
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Session ended - scan the QR and order again to play");
      int sc = Math.max(0, Math.min(100000, ((Number) b.getOrDefault("score", 0)).intValue())),
          gain = Math.min(10, sc / 100);
      long now = System.currentTimeMillis();
      if (now - c.lastGameMs < 60000)
        gain = 0;
      else
        c.lastGameMs = now; // 1 reward per minute
      gain = 0;
      custs.save(c);
      return Map.of("gained", gain, "coins", c.coins);
    }

    @GetMapping("/customers/me/orders")
    List<Ord> myOrders(@RequestHeader(value = "X-Customer-Token", required = false) String t) {
      return orders.findTop20ByCustomerIdOrderByIdDesc(who(t).id);
    }

    @GetMapping("/tables/live")
    List<Map<String, Object>> liveTables(@RequestHeader(value = "Authorization", required = false) String k) {
      StaffUser u = auth(k, false);
      return orders
          .findByRestaurantIdAndCreatedAtAfter(u.restaurantId, Instant.now().minusSeconds(3600),
              org.springframework.data.domain.PageRequest.of(0, 500))
          .stream().filter(o -> !"CANCELLED".equals(o.status)).map(o -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("table", o.tableNo);
            m.put("id", o.id);
            m.put("total", o.total);
            m.put("paid", o.paid);
            m.put("status", o.status);
            m.put("at", o.createdAt);
            Customer c = o.customerId == null ? null : custs.findById(o.customerId).orElse(null);
            if (c != null) {
              m.put("name", c.name);
              m.put("phone", c.phone);
              m.put("email", c.email);
            }
            return m;
          }).toList();
    }

    @GetMapping("/leaderboard")
    List<Map<String, Object>> board() {
      return custs.findTop10ByRestaurantIdOrderByCoinsDesc(rest().id).stream()
          .map(c -> Map.<String, Object>of("name", c.name, "coins", c.coins)).toList();
    }

    // ---------- service requests (waiter, staff, water, bill) ----------
    static final List<String> RT = List.of("WAITER", "STAFF", "WATER", "BILL");

    @PostMapping("/requests")
    Req request(@RequestBody Req in) {
      Restaurant r = rest();
      if (in.tableNo < 1 || in.tableNo > r.tableCount)
        throw bad("Unknown table");
      if (!RT.contains(in.type))
        throw bad("Unknown request");
      Req e = reqs.findFirstByRestaurantIdAndTableNoAndTypeAndDoneFalse(r.id, in.tableNo, in.type);
      if (e != null)
        return e;
      Req q = new Req();
      q.restaurantId = r.id;
      q.tableNo = in.tableNo;
      q.type = in.type;
      q.orderId = in.orderId;
      Req sv = reqs.save(q);
      ping(r.id, "request");
      return sv;
    }

    @GetMapping("/requests/open")
    List<Req> openFor(@RequestParam int table) {
      return reqs.findByRestaurantIdAndTableNoAndDoneFalse(rest().id, table);
    }

    @GetMapping("/requests")
    List<Req> openAll(@RequestHeader(value = "Authorization", required = false) String k) {
      StaffUser u = auth(k, false);
      return reqs.findByRestaurantIdAndDoneFalseOrderByIdAsc(u.restaurantId);
    }

    @PatchMapping("/requests/{id}/done")
    Req reqDone(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id) {
      StaffUser u = auth(k, false);
      Req q = reqs.findById(id).orElseThrow(() -> bad("Not found"));
      if (!q.restaurantId.equals(u.restaurantId))
        throw deny("Not your request");
      q.done = true;
      Req sv = reqs.save(q);
      ping(q.restaurantId, "request");
      return sv;
    }

    // ---------- staff accounts ----------
    Map<String, Object> staffView(StaffUser u) {
      Restaurant r = u.restaurantId == null ? null : rests.findById(u.restaurantId).orElse(null);
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("token", Jwt.sign(jwtSecret, u.role, u.id, "SUPER".equals(u.role) ? 8 * 3600 : 7 * 86400));
      m.put("name", u.name);
      m.put("email", u.email);
      m.put("role", u.role);
      m.put("restaurantName", r == null ? "" : r.name);
      m.put("restaurantCode", r == null ? "" : r.code);
      return m;
    }

    /**
     * Kitchen staff join their restaurant with its kitchen join code. Admin
     * accounts are issued by the platform owner.
     */
    @PostMapping("/staff/register")
    Map<String, Object> staffRegister(@RequestBody Map<String, String> b) {
      Restaurant r = rests.findByKitchenCode(b.getOrDefault("code", "").trim().toUpperCase());
      if (r == null)
        throw deny("Invalid kitchen join code");
      if (!r.active)
        throw deny("This restaurant is currently disabled");
      String em = b.getOrDefault("email", "").trim().toLowerCase(), pw = b.getOrDefault("password", "");
      if (!em.contains("@") || pw.length() < 8)
        throw bad("Enter a valid email and a password of 8+ characters");
      if (staff.findByEmail(em) != null)
        throw bad("Email already registered - please sign in");
      StaffUser u = new StaffUser();
      u.email = em;
      u.name = b.getOrDefault("name", "").isBlank() ? em.split("@")[0] : b.get("name").trim();
      u.role = "KITCHEN";
      u.restaurantId = r.id;
      u.pwHash = enc.encode(pw);
      staff.save(u);
      return Map.of("ok", true);
    }

    @PostMapping("/staff/login")
    Map<String, Object> staffLogin(@RequestBody Map<String, String> b) {
      String em = b.getOrDefault("email", "").trim().toLowerCase(), lk = pf.lockKey(em);
      pf.checkLock(lk);
      StaffUser u = staff.findByEmail(em);
      if (u == null || !enc.matches(b.getOrDefault("password", ""), u.pwHash)) {
        boolean locked = pf.failed(lk);
        pf.audit("LOGIN_FAILED", em, null, null,
            locked ? "Locked for 15 minutes after repeated failures" : "Wrong email or password");
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Wrong email or password");
      }
      pf.ok(lk);
      if ("admin".equals(b.get("panel")) && !"ADMIN".equals(u.role))
        throw deny("This account does not have admin access");
      if ("super".equals(b.get("panel")) && !"SUPER".equals(u.role))
        throw deny("This is not a platform owner account");
      if ("kitchen".equals(b.get("panel")) && "SUPER".equals(u.role))
        throw deny("Platform accounts cannot use the kitchen panel");
      if (pf.maintenance && !"SUPER".equals(u.role))
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
            pf.maintenanceMessage == null || pf.maintenanceMessage.isBlank()
                ? "DineQbit is down for maintenance. Please try again shortly."
                : pf.maintenanceMessage);
      if (u.restaurantId != null)
        activeOf(u.restaurantId);
      pf.audit("LOGIN_OK", u.email, u.role, u.restaurantId, b.getOrDefault("panel", ""));
      return staffView(u);
    }

    @GetMapping("/staff")
    List<Map<String, Object>> staffList(@RequestHeader(value = "Authorization", required = false) String k) {
      StaffUser me = auth(k, true);
      return staff.findByRestaurantId(me.restaurantId).stream()
          .map(u -> Map.<String, Object>of("id", u.id, "name", u.name, "email", u.email, "role", u.role)).toList();
    }

    @DeleteMapping("/staff/{id}")
    void staffDelete(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id) {
      StaffUser me = auth(k, true);
      StaffUser t = staff.findById(id).orElseThrow(() -> bad("Not found"));
      if (!me.restaurantId.equals(t.restaurantId))
        throw deny("Not your staff member");
      if (me.id.equals(t.id))
        throw bad("You cannot remove your own account");
      staff.deleteById(id);
      staffCache.remove(id);
    }

    // ---------- platform owner: create restaurants and issue their admin logins
    // ----------
    void seedMenu(Long rid) {
      Object[][] d = { { "Margherita Pizza", "Main Course", 249 }, { "Veg Burger", "Starters", 149 },
          { "Pasta Alfredo", "Main Course", 229 }, { "Masala Dosa", "Starters", 120 },
          { "Chicken Biryani", "Main Course", 260 }, { "Cold Coffee", "Drinks", 90 }, { "Fresh Juice", "Drinks", 80 },
          { "Brownie", "Desserts", 110 } };
      for (Object[] r : d) {
        MenuItem i = new MenuItem();
        i.restaurantId = rid;
        i.name = (String) r[0];
        i.category = (String) r[1];
        i.price = (Integer) r[2];
        menu.save(i);
      }
    }

    // ---------- feedback: customers rate dishes after they are served; the rating
    // shows under each dish ----------
    String clean(String t, int max) {
      if (t == null)
        return null;
      String x = t.replaceAll("\\p{Cntrl}", " ").trim();
      if (x.isEmpty())
        return null;
      return x.length() > max ? x.substring(0, max) : x;
    }

    Map<String, Object> pub(Feedback f) {
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("name", f.customerName);
      m.put("rating", f.rating);
      m.put("message", f.message);
      m.put("source", f.source);
      m.put("edited", f.edited);
      m.put("reply", f.reply);
      m.put("repliedAt", f.repliedAt);
      m.put("createdAt", f.createdAt);
      return m;
    }

    void fbChanged(Long rid) {
      fbCache.remove(rid);
      ping(rid, "feedback");
    }

    @PostMapping("/feedback")
    Map<String, Object> leaveFeedback(@RequestBody Map<String, Object> b) {
      Restaurant r = rest();
      String ref = String.valueOf(b.getOrDefault("ref", ""));
      Ord o = orders.findByClientRef(ref);
      if (o == null || !o.restaurantId.equals(r.id))
        throw bad("Order not found");
      if (!"SERVED".equals(o.status))
        throw bad("You can leave feedback once your order is served");
      Object raw = b.get("items");
      if (!(raw instanceof List<?> li) || li.isEmpty() || li.size() > 40)
        throw bad("Rate at least one dish");
      String who = "Guest";
      if (o.customerId != null) {
        Customer cu = custs.findById(o.customerId).orElse(null);
        if (cu != null && cu.name != null && !cu.name.isBlank())
          who = cu.name.trim().split("\\s+")[0];
      }
      int saved = 0;
      for (Object it : li) {
        if (!(it instanceof Map<?, ?> m))
          continue;
        Long mid;
        int rating;
        try {
          mid = ((Number) m.get("menuItemId")).longValue();
          rating = ((Number) m.get("rating")).intValue();
        } catch (Exception e) {
          continue;
        }
        if (rating < 1 || rating > 5)
          continue;
        Line line = null;
        for (Line l : o.items)
          if (mid.equals(l.menuItemId)) {
            line = l;
            break;
          }
        if (line == null)
          continue;
        if (fbs.existsByOrderIdAndMenuItemId(o.id, mid))
          continue;
        Feedback f = new Feedback();
        f.restaurantId = r.id;
        f.orderId = o.id;
        f.menuItemId = mid;
        f.dishName = line.name;
        f.customerId = o.customerId;
        f.customerName = who;
        f.rating = rating;
        Object cm = m.get("comment");
        f.message = clean(cm == null ? null : cm.toString(), 255);
        fbs.save(f);
        saved++;
      }
      if (saved == 0)
        throw bad("Nothing to save - rate a dish you ordered (each dish can be reviewed once per order)");
      fbChanged(r.id);
      return Map.of("saved", saved);
    }

    @GetMapping("/feedback/summary")
    Map<Long, Map<String, Object>> fbSummary() {
      Long rid = rest().id;
      Cached<Map<Long, Map<String, Object>>> c = fbCache.get(rid);
      if (c != null && c.exp > System.currentTimeMillis())
        return c.v;
      Map<Long, Map<String, Object>> per = new LinkedHashMap<>();
      for (Object[] row : fbs.summary(rid)) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("avg", Math.round(((Number) row[1]).doubleValue() * 10) / 10.0);
        m.put("count", ((Number) row[2]).longValue());
        per.put(((Number) row[0]).longValue(), m);
      }
      for (Feedback f : fbs.findTop200ByRestaurantIdAndHiddenFalseAndMessageNotNullOrderByIdDesc(rid)) {
        if (f.menuItemId == null)
          continue;
        Map<String, Object> m = per.computeIfAbsent(f.menuItemId, k -> {
          Map<String, Object> n = new LinkedHashMap<>();
          n.put("avg", 0.0);
          n.put("count", 0L);
          return n;
        });
        if (m.containsKey("latest"))
          continue;
        Map<String, Object> l = new LinkedHashMap<>();
        l.put("name", f.customerName);
        l.put("rating", f.rating);
        l.put("message", f.message);
        l.put("source", f.source);
        m.put("latest", l);
      }
      fbCache.put(rid, new Cached<>(per, 20_000));
      return per;
    }

    @GetMapping("/feedback/dish/{id}")
    List<Map<String, Object>> dishReviews(@PathVariable Long id) {
      return fbs.findTop20ByRestaurantIdAndMenuItemIdAndHiddenFalseOrderByIdDesc(rest().id, id).stream()
          .map(f -> pub(f)).toList();
    }

    // restaurant admin: add notes, edit comments, hide abusive reviews. Customers'
    // star ratings are never changed.
    @GetMapping("/admin/feedback")
    List<Map<String, Object>> adminFeedback(@RequestHeader(value = "Authorization", required = false) String k) {
      StaffUser u = auth(k, true);
      return fbs.findTop300ByRestaurantIdOrderByIdDesc(u.restaurantId).stream().map(f -> {
        Map<String, Object> m = pub(f);
        m.put("id", f.id);
        m.put("menuItemId", f.menuItemId);
        m.put("dishName", f.dishName);
        m.put("hidden", f.hidden);
        m.put("orderId", f.orderId);
        return m;
      }).toList();
    }

    @PostMapping("/admin/feedback")
    Map<String, Object> adminAddFeedback(@RequestHeader(value = "Authorization", required = false) String k,
        @RequestBody Map<String, Object> b) {
      StaffUser u = auth(k, true);
      Long mid = b.get("menuItemId") == null ? null : ((Number) b.get("menuItemId")).longValue();
      MenuItem mi = null;
      if (mid != null) {
        mi = menu.findById(mid).orElse(null);
        if (mi == null || !mi.restaurantId.equals(u.restaurantId))
          throw bad("Pick a dish from your menu");
      }
      int rating = b.get("rating") == null ? 0 : ((Number) b.get("rating")).intValue();
      if (rating < 0 || rating > 5)
        throw bad("Rating must be 0 to 5");
      String msg = clean(b.get("message") == null ? null : b.get("message").toString(), 255),
          name = clean(b.get("name") == null ? null : b.get("name").toString(), 40);
      if (msg == null && rating == 0)
        throw bad("Write a note or choose stars");
      Feedback f = new Feedback();
      f.restaurantId = u.restaurantId;
      f.menuItemId = mid;
      f.dishName = mi == null ? null : mi.name;
      f.customerName = name == null ? "Restaurant" : name;
      f.rating = rating;
      f.message = msg;
      f.source = "STAFF";
      fbs.save(f);
      fbChanged(u.restaurantId);
      return Map.of("id", f.id);
    }

    @PutMapping("/admin/feedback/{id}")
    Map<String, Object> adminEditFeedback(@RequestHeader(value = "Authorization", required = false) String k,
        @PathVariable Long id, @RequestBody Map<String, Object> b) {
      StaffUser u = auth(k, true);
      Feedback f = fbs.findById(id).orElseThrow(() -> bad("Not found"));
      if (!f.restaurantId.equals(u.restaurantId))
        throw deny("Not your feedback");
      String msg = clean(b.get("message") == null ? null : b.get("message").toString(), 255);
      if ("CUSTOMER".equals(f.source)) {
        if (!Objects.equals(msg, f.message)) {
          f.message = msg;
          f.edited = true;
        }
      } else {
        f.message = msg;
        if (b.get("rating") != null) {
          int rt = ((Number) b.get("rating")).intValue();
          if (rt < 0 || rt > 5)
            throw bad("Rating must be 0 to 5");
          f.rating = rt;
        }
        String name = clean(b.get("name") == null ? null : b.get("name").toString(), 40);
        if (name != null)
          f.customerName = name;
      }
      if (b.containsKey("reply")) {
        String rp = clean(b.get("reply") == null ? null : b.get("reply").toString(), 255);
        if (!Objects.equals(rp, f.reply)) {
          f.reply = rp;
          f.repliedAt = rp == null ? null : Instant.now();
        }
      }
      fbs.save(f);
      fbChanged(u.restaurantId);
      return Map.of("ok", true);
    }

    @PatchMapping("/admin/feedback/{id}/hidden")
    Map<String, Object> adminHideFeedback(@RequestHeader(value = "Authorization", required = false) String k,
        @PathVariable Long id, @RequestParam boolean value) {
      StaffUser u = auth(k, true);
      Feedback f = fbs.findById(id).orElseThrow(() -> bad("Not found"));
      if (!f.restaurantId.equals(u.restaurantId))
        throw deny("Not your feedback");
      f.hidden = value;
      fbs.save(f);
      fbChanged(u.restaurantId);
      return Map.of("hidden", f.hidden);
    }

    @DeleteMapping("/admin/feedback/{id}")
    void adminDeleteFeedback(@RequestHeader(value = "Authorization", required = false) String k,
        @PathVariable Long id) {
      StaffUser u = auth(k, true);
      Feedback f = fbs.findById(id).orElse(null);
      if (f == null)
        return;
      if (!f.restaurantId.equals(u.restaurantId))
        throw deny("Not your feedback");
      if (!"STAFF".equals(f.source))
        throw deny("Customer reviews can be hidden but not deleted");
      fbs.deleteById(id);
      fbChanged(u.restaurantId);
    }

    @GetMapping("/promos")
    List<Promo> promos() {
      Instant now = Instant.now();
      return promoRepo.findByRestaurantIdOrderByIdDesc(rest().id).stream()
          .filter(p -> p.active && (p.endsAt == null || p.endsAt.isAfter(now))).toList();
    }

    @GetMapping("/platform/restaurants/{id}/promos")
    List<Promo> pPromos(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id) {
      sup(k);
      return promoRepo.findByRestaurantIdOrderByIdDesc(id);
    }

    @PostMapping("/platform/restaurants/{id}/promos")
    Promo pAddPromo(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id,
        @RequestBody Map<String, String> b) {
      sup(k);
      rests.findById(id).orElseThrow(() -> bad("Restaurant not found"));
      String title = b.getOrDefault("title", "").trim(), img = b.getOrDefault("imageUrl", "").trim(),
          link = b.getOrDefault("linkUrl", "").trim(), end = b.getOrDefault("endDate", "").trim();
      if (title.isEmpty())
        throw bad("Enter a headline for the offer");
      if ((!img.isEmpty() && !img.matches("(?i)https?://.+")) || (!link.isEmpty() && !link.matches("(?i)https?://.+")))
        throw bad("Image and link must start with http:// or https://");
      Promo p = new Promo();
      p.restaurantId = id;
      p.title = title;
      p.message = b.getOrDefault("message", "").trim();
      p.imageUrl = img;
      p.linkUrl = link;
      if (!end.isEmpty()) {
        try {
          p.endsAt = LocalDate.parse(end).plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant();
        } catch (Exception e) {
          throw bad("Use a valid end date");
        }
      }
      return promoRepo.save(p);
    }

    @PatchMapping("/platform/promos/{id}/active")
    Promo pPromoActive(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id,
        @RequestParam boolean value) {
      sup(k);
      Promo p = promoRepo.findById(id).orElseThrow(() -> bad("Not found"));
      p.active = value;
      return promoRepo.save(p);
    }

    @DeleteMapping("/platform/promos/{id}")
    void pPromoDelete(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id) {
      sup(k);
      promoRepo.deleteById(id);
    }

    @GetMapping("/platform/restaurants")
    List<Map<String, Object>> pList(@RequestHeader(value = "Authorization", required = false) String k) {
      sup(k);
      return rests.findAll().stream().map(r -> {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.id);
        m.put("name", r.name);
        m.put("code", r.code);
        m.put("tables", r.tableCount);
        m.put("active", r.active);
        m.put("orders", orders.countByRestaurantId(r.id));
        PlanService.Eff ef = plans.eff(r.id);
        m.put("dbSchema", TenantViews.schemaOf(r.code));
        m.put("plan", ef.storedPlan());
        m.put("planStatus", ef.status());
        m.put("expiresAt", ef.expiresAt());
        m.put("cycle", ef.cycle());
        m.put("adminEmail", staff.findByRestaurantId(r.id).stream().filter(s -> "ADMIN".equals(s.role))
            .map(s -> s.email).findFirst().orElse(""));
        return m;
      }).toList();
    }

    @PostMapping("/platform/restaurants")
    Map<String, Object> pCreate(@RequestHeader(value = "Authorization", required = false) String k,
        @RequestBody Map<String, String> b) {
      StaffUser su = sup(k);
      String nm = b.getOrDefault("name", "").trim(), an = b.getOrDefault("adminName", "").trim(),
          ae = b.getOrDefault("adminEmail", "").trim().toLowerCase(), ap = b.getOrDefault("adminPassword", "");
      if (nm.isEmpty())
        throw bad("Enter the restaurant name");
      if (!ae.contains("@") || ap.length() < 8)
        throw bad("Enter a valid admin email and a password of 8+ characters");
      if (staff.findByEmail(ae) != null)
        throw bad("That email is already used by another account");
      Restaurant r = new Restaurant();
      r.name = nm;
      String want = b.getOrDefault("code", "").trim().toUpperCase();
      if (!want.isEmpty()) {
        if (!want.matches("[A-Z0-9]{4,12}"))
          throw bad("The restaurant code must be 4 to 12 letters or numbers (for example 2343)");
        if (rests.existsByCode(want))
          throw bad("The code " + want + " is already used by another restaurant");
        r.code = want;
      } else
        r.code = randCode(6, rests::existsByCode);
      r.kitchenCode = randCode(8, rests::existsByKitchenCode);
      saveRest(r);
      StaffUser u = new StaffUser();
      u.email = ae;
      u.name = an.isEmpty() ? nm + " Admin" : an;
      u.role = "ADMIN";
      u.restaurantId = r.id;
      u.pwHash = enc.encode(ap);
      staff.save(u);
      seedMenu(r.id);
      String pl = b.getOrDefault("plan", "FREE");
      if (!Plans.valid(pl))
        pl = "FREE";
      String cy = "YEARLY".equals(b.get("cycle")) ? "YEARLY" : "MONTHLY";
      plans.ensure(r.id, pl, cy, "FREE".equals(pl) ? null : PlanService.addPeriod(Instant.now(), cy));
      tv.build(r.id, r.code);
      pf.audit("RESTAURANT_CREATED", su.email, su.role, r.id, nm + " on " + pl);
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("id", r.id);
      m.put("name", r.name);
      m.put("code", r.code);
      m.put("kitchenCode", r.kitchenCode);
      m.put("adminEmail", ae);
      return m;
    }

    @PatchMapping("/platform/restaurants/{id}/active")
    Map<String, Object> pActive(@RequestHeader(value = "Authorization", required = false) String k,
        @PathVariable Long id, @RequestParam boolean value) {
      StaffUser su = sup(k);
      Restaurant r = rests.findById(id).orElseThrow(() -> bad("Not found"));
      r.active = value;
      saveRest(r);
      pf.audit(value ? "RESTAURANT_ENABLED" : "RESTAURANT_DISABLED", su.email, su.role, id, r.name);
      return Map.of("active", r.active);
    }

    @PostMapping("/platform/restaurants/{id}/reset-password")
    Map<String, Object> pReset(@RequestHeader(value = "Authorization", required = false) String k,
        @PathVariable Long id, @RequestBody Map<String, String> b) {
      StaffUser su = sup(k);
      String pw = b.getOrDefault("password", "");
      if (pw.length() < 8)
        throw bad("Password must be 8+ characters");
      StaffUser u = staff.findByRestaurantId(id).stream().filter(s -> "ADMIN".equals(s.role)).findFirst()
          .orElseThrow(() -> bad("No admin account found"));
      u.pwHash = enc.encode(pw);
      u.pwChangedAt = Instant.now();
      staff.save(u);
      staffCache.clear();
      pf.audit("PASSWORD_RESET", su.email, su.role, id, "Admin password reset by platform owner");
      return Map.of("ok", true);
    }
  }
}
