package com.dineqbit;

import com.dineqbit.App.*;
import java.time.*;
import java.util.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.*;

/**
 * Restaurant-side features beyond ordering: plan/usage, coupons, reservations,
 * refunds, support tickets, inventory and customer analytics.
 */
@RestController
@RequestMapping("/api")
public class Ext {
  final App.Api api;
  final PlanService plans;
  final Platform pf;
  final Coupons cps;
  final CouponRepo coupons;
  final ResvRepo resv;
  final RefundRepo refunds;
  final TicketRepo tickets;
  final TicketMsgRepo msgs;
  final InvRepo inv;
  final OrdRepo orders;
  final CustRepo custs;
  final MenuRepo menu;

  public Ext(App.Api api, PlanService plans, Platform pf, Coupons cps, CouponRepo coupons, ResvRepo resv,
      RefundRepo refunds, TicketRepo tickets, TicketMsgRepo msgs, InvRepo inv, OrdRepo orders, CustRepo custs,
      MenuRepo menu) {
    this.api = api;
    this.plans = plans;
    this.pf = pf;
    this.cps = cps;
    this.coupons = coupons;
    this.resv = resv;
    this.refunds = refunds;
    this.tickets = tickets;
    this.msgs = msgs;
    this.inv = inv;
    this.orders = orders;
    this.custs = custs;
    this.menu = menu;
  }

  StaffUser adm(String k, String feature) {
    StaffUser u = api.auth(k, true);
    if (feature != null)
      plans.need(u.restaurantId, feature);
    return u;
  }

  static double num(Object o) {
    return o instanceof Number n ? n.doubleValue() : 0;
  }

  // ---------- plan, limits and usage ----------
  @GetMapping("/features")
  Map<String, Object> features(@RequestHeader(value = "Authorization", required = false) String k) {
    StaffUser u = api.auth(k, false);
    Long rid = u.restaurantId;
    PlanService.Eff e = plans.eff(rid);
    Restaurant r = api.restById(rid);
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("plan", e.planId());
    m.put("planName", e.plan().name());
    m.put("storedPlan", e.storedPlan());
    m.put("status", e.status());
    m.put("expiresAt", e.expiresAt());
    m.put("daysLeft", e.daysLeft());
    m.put("cycle", e.cycle());
    m.put("features", e.plan().features());
    Map<String, Object> lim = new LinkedHashMap<>();
    lim.put("tables", Math.min(50, e.plan().maxTables()));
    lim.put("menu", e.plan().maxMenu());
    lim.put("ordersMonth", e.plan().maxOrdersMonth());
    lim.put("storageMb", e.plan().storageMb());
    m.put("limits", lim);
    Map<String, Object> use = new LinkedHashMap<>();
    use.put("tables", r.tableCount);
    use.put("menu", menu.countByRestaurantId(rid));
    use.put("ordersMonth", orders.countByRestaurantIdAndCreatedAtAfter(rid, App.Api.monthStart()));
    m.put("usage", use);
    m.put("plans", Plans.ALL);
    m.put("featureLabels", Plans.FEATURES);
    return m;
  }

  // ---------- coupons ----------
  @GetMapping("/coupons")
  List<M.Coupon> couponList(@RequestHeader(value = "Authorization", required = false) String k) {
    return coupons.findByRestaurantIdOrderByIdDesc(adm(k, "coupons").restaurantId);
  }

  @PostMapping("/coupons")
  M.Coupon couponSave(@RequestHeader(value = "Authorization", required = false) String k, @RequestBody M.Coupon in) {
    StaffUser u = adm(k, "coupons");
    String code = Coupons.norm(in.code);
    if (code.length() < 3 || code.length() > 20)
      throw api.bad("Coupon code must be 3 to 20 letters or numbers");
    String kind = "FLAT".equals(in.kind) ? "FLAT" : "PERCENT";
    if (in.amount <= 0 || ("PERCENT".equals(kind) && in.amount > 100))
      throw api.bad(
          "PERCENT".equals(kind) ? "Enter a discount between 1 and 100 percent" : "Enter a discount amount above zero");
    M.Coupon c = in.id == null ? new M.Coupon() : coupons.findById(in.id).orElseThrow(() -> api.bad("Not found"));
    if (c.restaurantId != null && !c.restaurantId.equals(u.restaurantId))
      throw api.deny("Not your coupon");
    M.Coupon dup = coupons.findByRestaurantIdAndCodeIgnoreCase(u.restaurantId, code);
    if (dup != null && !dup.id.equals(c.id))
      throw api.bad("You already have a coupon with this code");
    c.restaurantId = u.restaurantId;
    c.code = code;
    c.title = api.clean(in.title, 80);
    c.kind = kind;
    c.amount = in.amount;
    c.minOrder = in.minOrder != null && in.minOrder > 0 ? in.minOrder : null;
    c.maxDiscount = in.maxDiscount != null && in.maxDiscount > 0 ? in.maxDiscount : null;
    c.usageLimit = in.usageLimit != null && in.usageLimit > 0 ? in.usageLimit : null;
    c.perCustomer = in.perCustomer != null && in.perCustomer > 0 ? in.perCustomer : null;
    c.startsAt = in.startsAt;
    c.expiresAt = in.expiresAt;
    c.active = in.active;
    c.visible = in.visible;
    return coupons.save(c);
  }

  @PatchMapping("/coupons/{id}/active")
  M.Coupon couponActive(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id,
      @RequestParam boolean value) {
    StaffUser u = adm(k, "coupons");
    M.Coupon c = coupons.findById(id).orElseThrow(() -> api.bad("Not found"));
    if (!c.restaurantId.equals(u.restaurantId))
      throw api.deny("Not your coupon");
    c.active = value;
    return coupons.save(c);
  }

  @DeleteMapping("/coupons/{id}")
  void couponDelete(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id) {
    StaffUser u = adm(k, "coupons");
    M.Coupon c = coupons.findById(id).orElse(null);
    if (c == null)
      return;
    if (!c.restaurantId.equals(u.restaurantId))
      throw api.deny("Not your coupon");
    coupons.deleteById(id);
  }

  /**
   * What customers see on the cart screen: coupons the restaurant chose to show.
   */
  @GetMapping("/coupons/public")
  List<Map<String, Object>> couponPublic() {
    Long rid = api.rest().id;
    if (!plans.has(rid, "coupons"))
      return List.of();
    Instant now = Instant.now();
    List<Map<String, Object>> out = new ArrayList<>();
    for (M.Coupon c : coupons.findByRestaurantIdOrderByIdDesc(rid)) {
      if (!c.active || !c.visible || (c.expiresAt != null && c.expiresAt.isBefore(now))
          || (c.startsAt != null && c.startsAt.isAfter(now))
          || (c.usageLimit != null && c.usedCount != null && c.usedCount >= c.usageLimit))
        continue;
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("code", c.code);
      m.put("title", c.title);
      m.put("kind", c.kind);
      m.put("amount", c.amount);
      m.put("minOrder", c.minOrder);
      m.put("maxDiscount", c.maxDiscount);
      out.add(m);
    }
    return out;
  }

  @PostMapping("/coupons/validate")
  Map<String, Object> couponValidate(@RequestHeader(value = "X-Customer-Token", required = false) String ct,
      @RequestBody Map<String, Object> b) {
    Restaurant r = api.rest();
    Customer cu = (ct == null || ct.isBlank()) ? null : custs.findByToken(ct);
    if (cu != null && !cu.restaurantId.equals(r.id))
      cu = null;
    Coupons.Hit h = cps.check(r.id, String.valueOf(b.getOrDefault("code", "")), num(b.get("subtotal")), cu);
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("code", h.coupon().code);
    m.put("title", h.coupon().title);
    m.put("discount", h.discount());
    return m;
  }

  // ---------- reservations ----------
  static final List<String> RSV = List.of("PENDING", "CONFIRMED", "SEATED", "COMPLETED", "CANCELLED", "NO_SHOW");

  void fillResv(M.Reservation r, M.Reservation in, Long rid, boolean future) {
    String name = api.clean(in.customerName, 60), phone = in.phone == null ? "" : in.phone.replaceAll("[^0-9+]", "");
    if (name == null)
      throw api.bad("Enter the guest's name");
    if (phone.length() < 7 || phone.length() > 15)
      throw api.bad("Enter a valid phone number");
    if (in.partySize < 1 || in.partySize > 30)
      throw api.bad("Party size must be between 1 and 30");
    LocalDate d;
    try {
      d = LocalDate.parse(in.slotDate);
      LocalTime.parse(in.slotTime);
    } catch (Exception e) {
      throw api.bad("Choose a valid date and time");
    }
    if (future && d.isBefore(LocalDate.now()))
      throw api.bad("Choose today or a later date");
    r.restaurantId = rid;
    r.customerName = name;
    r.phone = phone;
    r.partySize = in.partySize;
    r.slotDate = in.slotDate;
    r.slotTime = in.slotTime;
    r.note = api.clean(in.note, 200);
    r.updatedAt = Instant.now();
  }

  @GetMapping("/reservations")
  List<M.Reservation> rsvList(@RequestHeader(value = "Authorization", required = false) String k) {
    return resv.findTop300ByRestaurantIdOrderBySlotDateDescSlotTimeDesc(adm(k, "reservations").restaurantId);
  }

  @PostMapping("/reservations")
  M.Reservation rsvSave(@RequestHeader(value = "Authorization", required = false) String k,
      @RequestBody M.Reservation in) {
    StaffUser u = adm(k, "reservations");
    M.Reservation r = in.id == null ? new M.Reservation()
        : resv.findById(in.id).orElseThrow(() -> api.bad("Not found"));
    if (r.restaurantId != null && !r.restaurantId.equals(u.restaurantId))
      throw api.deny("Not your reservation");
    fillResv(r, in, u.restaurantId, in.id == null);
    if (in.tableNo != null && (in.tableNo < 1 || in.tableNo > api.restById(u.restaurantId).tableCount))
      throw api.bad("That table number doesn't exist");
    r.tableNo = in.tableNo;
    r.status = in.status != null && RSV.contains(in.status) ? in.status : (in.id == null ? "CONFIRMED" : r.status);
    if (in.id == null)
      r.source = "ADMIN";
    M.Reservation sv = resv.save(r);
    api.ping(u.restaurantId, "reservation");
    return sv;
  }

  @PatchMapping("/reservations/{id}/status")
  M.Reservation rsvStatus(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id,
      @RequestParam String value) {
    StaffUser u = adm(k, "reservations");
    if (!RSV.contains(value))
      throw api.bad("Unknown status");
    M.Reservation r = resv.findById(id).orElseThrow(() -> api.bad("Not found"));
    if (!r.restaurantId.equals(u.restaurantId))
      throw api.deny("Not your reservation");
    r.status = value;
    r.updatedAt = Instant.now();
    return resv.save(r);
  }

  @DeleteMapping("/reservations/{id}")
  void rsvDelete(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id) {
    StaffUser u = adm(k, "reservations");
    M.Reservation r = resv.findById(id).orElse(null);
    if (r == null)
      return;
    if (!r.restaurantId.equals(u.restaurantId))
      throw api.deny("Not your reservation");
    resv.deleteById(id);
  }

  /** Public: a guest asks for a table (from the customer app link). */
  @PostMapping("/reservations/request")
  Map<String, Object> rsvRequest(@RequestBody M.Reservation in) {
    Restaurant r = api.rest();
    if (!plans.has(r.id, "reservations"))
      throw api.bad("This restaurant is not taking online bookings");
    M.Reservation x = new M.Reservation();
    fillResv(x, in, r.id, true);
    x.status = "PENDING";
    x.source = "CUSTOMER";
    resv.save(x);
    api.ping(r.id, "reservation");
    return Map.of("ok", true, "restaurant", r.name);
  }

  // ---------- refunds ----------
  @GetMapping("/refunds")
  List<M.Refund> refundList(@RequestHeader(value = "Authorization", required = false) String k) {
    return refunds.findTop300ByRestaurantIdOrderByIdDesc(adm(k, "refunds").restaurantId);
  }

  @PostMapping("/refunds")
  M.Refund refundCreate(@RequestHeader(value = "Authorization", required = false) String k,
      @RequestBody Map<String, Object> b) {
    StaffUser u = adm(k, "refunds");
    Long oid = b.get("orderId") instanceof Number n ? n.longValue() : null;
    if (oid == null)
      throw api.bad("Choose an order");
    Ord o = orders.findById(oid).orElseThrow(() -> api.bad("Order not found"));
    if (!o.restaurantId.equals(u.restaurantId))
      throw api.deny("Not your order");
    if (!o.paid)
      throw api.bad("Only paid orders can be refunded");
    double already = refunds.findByOrderId(oid).stream().filter(x -> !"REJECTED".equals(x.status))
        .mapToDouble(x -> x.amount).sum(), left = o.total - already, amt = num(b.get("amount"));
    if (amt <= 0 || amt > left + 0.001)
      throw api.bad("You can refund at most \u20B9" + Math.round(left * 100) / 100.0 + " for this order");
    M.Refund r = new M.Refund();
    r.restaurantId = u.restaurantId;
    r.orderId = oid;
    r.amount = amt;
    r.reason = api.clean(String.valueOf(b.getOrDefault("reason", "")), 200);
    r.requestedBy = "ADMIN";
    r = refunds.save(r);
    pf.audit("REFUND_CREATED", u.email, u.role, u.restaurantId, "Order " + oid + " \u20B9" + amt);
    return r;
  }

  @PatchMapping("/refunds/{id}/status")
  M.Refund refundStatus(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id,
      @RequestBody Map<String, Object> b) {
    StaffUser u = adm(k, "refunds");
    M.Refund r = refunds.findById(id).orElseThrow(() -> api.bad("Not found"));
    if (!r.restaurantId.equals(u.restaurantId))
      throw api.deny("Not your refund");
    String to = String.valueOf(b.getOrDefault("status", ""));
    boolean okMove = ("REQUESTED".equals(r.status) && ("APPROVED".equals(to) || "REJECTED".equals(to)))
        || ("APPROVED".equals(r.status) && ("REFUNDED".equals(to) || "REJECTED".equals(to)));
    if (!okMove)
      throw api.bad("A " + r.status.toLowerCase() + " refund can't be moved to " + to.toLowerCase());
    r.status = to;
    r.note = api.clean(String.valueOf(b.getOrDefault("note", "")), 200) != null
        ? api.clean(String.valueOf(b.getOrDefault("note", "")), 200)
        : r.note;
    if ("REFUNDED".equals(to)) {
      r.processedAt = Instant.now();
      String mth = api.clean(String.valueOf(b.getOrDefault("method", "")), 30);
      r.method = mth == null ? "UPI" : mth;
    }
    if ("REJECTED".equals(to))
      r.processedAt = Instant.now();
    r = refunds.save(r);
    pf.audit("REFUND_" + to, u.email, u.role, u.restaurantId, "Refund " + id + " \u20B9" + r.amount);
    return r;
  }

  // ---------- support tickets (restaurant -> platform owner) ----------
  @GetMapping("/tickets")
  List<M.Ticket> ticketList(@RequestHeader(value = "Authorization", required = false) String k) {
    return tickets.findByRestaurantIdOrderByUpdatedAtDesc(api.auth(k, true).restaurantId);
  }

  @PostMapping("/tickets")
  M.Ticket ticketOpen(@RequestHeader(value = "Authorization", required = false) String k,
      @RequestBody Map<String, Object> b) {
    StaffUser u = api.auth(k, true);
    String subject = api.clean(String.valueOf(b.getOrDefault("subject", "")), 120),
        text = api.clean(String.valueOf(b.getOrDefault("message", "")), 2000);
    if (subject == null || text == null)
      throw api.bad("Enter a subject and describe the problem");
    if (tickets.findByRestaurantIdOrderByUpdatedAtDesc(u.restaurantId).stream()
        .filter(t -> "OPEN".equals(t.status) || "IN_PROGRESS".equals(t.status)).count() >= 20)
      throw api.bad("You have many open tickets already - please wait for replies or close some");
    M.Ticket t = new M.Ticket();
    t.restaurantId = u.restaurantId;
    t.restaurantName = api.restById(u.restaurantId).name;
    t.subject = subject;
    t.createdBy = u.name;
    String cat = String.valueOf(b.getOrDefault("category", "GENERAL")),
        pri = String.valueOf(b.getOrDefault("priority", "NORMAL"));
    t.category = List.of("GENERAL", "BILLING", "TECHNICAL", "PLAN", "FEATURE").contains(cat) ? cat : "GENERAL";
    t.priority = List.of("LOW", "NORMAL", "HIGH", "URGENT").contains(pri) ? pri : "NORMAL";
    t = tickets.save(t);
    addMsg(t, "RESTAURANT", u.name, text);
    return t;
  }

  M.TicketMsg addMsg(M.Ticket t, String author, String name, String body) {
    M.TicketMsg m = new M.TicketMsg();
    m.ticketId = t.id;
    m.restaurantId = t.restaurantId;
    m.author = author;
    m.authorName = name;
    m.body = body;
    return msgs.save(m);
  }

  M.Ticket mine(String k, Long id) {
    StaffUser u = api.auth(k, true);
    M.Ticket t = tickets.findById(id).orElseThrow(() -> api.bad("Ticket not found"));
    if (!t.restaurantId.equals(u.restaurantId))
      throw api.deny("Not your ticket");
    return t;
  }

  @GetMapping("/tickets/{id}")
  Map<String, Object> ticketOne(@RequestHeader(value = "Authorization", required = false) String k,
      @PathVariable Long id) {
    M.Ticket t = mine(k, id);
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("ticket", t);
    m.put("messages", msgs.findByTicketIdOrderByIdAsc(id));
    return m;
  }

  @PostMapping("/tickets/{id}/reply")
  M.TicketMsg ticketReply(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id,
      @RequestBody Map<String, Object> b) {
    M.Ticket t = mine(k, id);
    StaffUser u = api.auth(k, true);
    String text = api.clean(String.valueOf(b.getOrDefault("message", "")), 2000);
    if (text == null)
      throw api.bad("Write a reply first");
    M.TicketMsg m = addMsg(t, "RESTAURANT", u.name, text);
    t.status = "OPEN";
    t.lastReplyBy = "RESTAURANT";
    t.updatedAt = Instant.now();
    tickets.save(t);
    return m;
  }

  @PatchMapping("/tickets/{id}/close")
  M.Ticket ticketClose(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id) {
    M.Ticket t = mine(k, id);
    t.status = "CLOSED";
    t.updatedAt = Instant.now();
    return tickets.save(t);
  }

  // ---------- inventory ----------
  @GetMapping("/inventory")
  List<M.InventoryItem> invList(@RequestHeader(value = "Authorization", required = false) String k) {
    return inv.findTop500ByRestaurantIdOrderByNameAsc(adm(k, "inventory").restaurantId);
  }

  @PostMapping("/inventory")
  M.InventoryItem invSave(@RequestHeader(value = "Authorization", required = false) String k,
      @RequestBody M.InventoryItem in) {
    StaffUser u = adm(k, "inventory");
    String name = api.clean(in.name, 80);
    if (name == null)
      throw api.bad("Enter an item name");
    if (in.quantity < 0 || in.lowAt < 0)
      throw api.bad("Quantities can't be negative");
    M.InventoryItem x = in.id == null ? new M.InventoryItem()
        : inv.findById(in.id).orElseThrow(() -> api.bad("Not found"));
    if (x.restaurantId != null && !x.restaurantId.equals(u.restaurantId))
      throw api.deny("Not your item");
    x.restaurantId = u.restaurantId;
    x.name = name;
    x.unit = api.clean(in.unit, 12) == null ? "kg" : api.clean(in.unit, 12);
    x.quantity = in.quantity;
    x.lowAt = in.lowAt;
    x.costPerUnit = in.costPerUnit;
    x.supplier = api.clean(in.supplier, 80);
    x.updatedAt = Instant.now();
    return inv.save(x);
  }

  @PostMapping("/inventory/{id}/adjust")
  M.InventoryItem invAdjust(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id,
      @RequestBody Map<String, Object> b) {
    StaffUser u = adm(k, "inventory");
    M.InventoryItem x = inv.findById(id).orElseThrow(() -> api.bad("Not found"));
    if (!x.restaurantId.equals(u.restaurantId))
      throw api.deny("Not your item");
    x.quantity = Math.max(0, Math.round((x.quantity + num(b.get("delta"))) * 1000) / 1000.0);
    x.updatedAt = Instant.now();
    return inv.save(x);
  }

  @DeleteMapping("/inventory/{id}")
  void invDelete(@RequestHeader(value = "Authorization", required = false) String k, @PathVariable Long id) {
    StaffUser u = adm(k, "inventory");
    M.InventoryItem x = inv.findById(id).orElse(null);
    if (x == null)
      return;
    if (!x.restaurantId.equals(u.restaurantId))
      throw api.deny("Not your item");
    inv.deleteById(id);
  }

  // ---------- customer analytics ----------
  @GetMapping("/analytics/customers")
  Map<String, Object> customerAnalytics(@RequestHeader(value = "Authorization", required = false) String k) {
    StaffUser u = adm(k, "analytics_basic");
    Long rid = u.restaurantId;
    boolean adv = plans.has(rid, "analytics_advanced");
    Instant now = Instant.now();
    List<Customer> cs = custs.findByRestaurantId(rid);
    List<Ord> os = orders.findByRestaurantIdAndCreatedAtAfter(rid, now.minusSeconds(120L * 86400),
        PageRequest.of(0, 5000, Sort.by(Sort.Direction.DESC, "id")));
    Map<Long, double[]> agg = new HashMap<>();
    int guest = 0, counted = 0;
    int[] hours = new int[24], days = new int[7];
    ZoneId z = ZoneId.systemDefault();
    for (Ord o : os) {
      if ("CANCELLED".equals(o.status))
        continue;
      counted++;
      ZonedDateTime t = o.createdAt.atZone(z);
      hours[t.getHour()]++;
      days[t.getDayOfWeek().getValue() % 7]++;
      if (o.customerId == null) {
        guest++;
        continue;
      }
      double[] a = agg.computeIfAbsent(o.customerId, x -> new double[3]);
      a[0]++;
      a[1] += o.total;
      a[2] = Math.max(a[2], o.createdAt.toEpochMilli());
    }
    Instant monthStart = App.Api.monthStart();
    int newMonth = 0, repeat = 0;
    List<Map<String, Object>> rows = new ArrayList<>();
    List<Map<String, Object>> atRisk = new ArrayList<>();
    int[] freq = new int[4];
    int outstanding = 0;
    double spentAll = 0;
    for (Customer c : cs) {
      if (c.createdAt != null && c.createdAt.isAfter(monthStart))
        newMonth++;
      if (c.freeStarters != null)
        outstanding += c.freeStarters;
      double[] a = agg.get(c.id);
      int n = a == null ? 0 : (int) a[0];
      if (n >= 2)
        repeat++;
      spentAll += a == null ? 0 : a[1];
      if (n >= 1)
        freq[n == 1 ? 0 : n <= 3 ? 1 : n <= 6 ? 2 : 3]++;
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("id", c.id);
      m.put("name", c.name);
      m.put("email", c.email);
      m.put("orders", n);
      m.put("spent", a == null ? 0 : a[1]);
      m.put("lastOrderAt", a == null ? null : Instant.ofEpochMilli((long) a[2]));
      m.put("coins", c.coins);
      m.put("stamps", c.stamps == null ? 0 : c.stamps);
      rows.add(m);
      if (n >= 2 && a != null && now.toEpochMilli() - (long) a[2] > 21L * 86400_000)
        atRisk.add(m);
    }
    rows.sort((x, y) -> Double.compare(num(y.get("spent")), num(x.get("spent"))));
    Map<String, Object> out = new LinkedHashMap<>();
    out.put("advanced", adv);
    out.put("windowDays", 120);
    int withOrders = (int) rows.stream().filter(r -> num(r.get("orders")) > 0).count();
    out.put("customers", cs.size());
    out.put("newThisMonth", newMonth);
    out.put("withOrders", withOrders);
    out.put("repeat", repeat);
    out.put("repeatRate", withOrders == 0 ? 0 : Math.round(repeat * 1000.0 / withOrders) / 10.0);
    out.put("guestOrderShare", counted == 0 ? 0 : Math.round(guest * 1000.0 / counted) / 10.0);
    out.put("avgSpend", withOrders == 0 ? 0 : Math.round(spentAll / withOrders));
    out.put("top", rows.stream().filter(r -> num(r.get("orders")) > 0).limit(adv ? 15 : 5).toList());
    if (adv) {
      out.put("peakHours", hours);
      out.put("weekdays", days);
      out.put("frequency", freq);
      out.put("atRisk", atRisk.stream().limit(15).toList());
      out.put("freeStartersOutstanding", outstanding);
    }
    return out;
  }
}
