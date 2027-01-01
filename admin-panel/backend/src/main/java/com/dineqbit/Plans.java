package com.dineqbit;

import java.util.*;

/**
 * Subscription plans and the features / limits each one includes. Prices are in
 * rupees; edit them here. -1 means unlimited.
 */
public final class Plans {
  private Plans() {
  }

  public record Plan(String id, String name, int monthly, int yearly, int maxTables, int maxMenu, int maxOrdersMonth,
      int storageMb, List<String> features, String tagline) {
  }

  public static final LinkedHashMap<String, String> FEATURES = new LinkedHashMap<>();
  static {
    FEATURES.put("qr_ordering", "QR ordering");
    FEATURES.put("kitchen_panel", "Kitchen panel");
    FEATURES.put("loyalty", "Loyalty rewards");
    FEATURES.put("feedback", "Reviews & feedback");
    FEATURES.put("support", "Support tickets");
    FEATURES.put("reports_basic", "Sales reports (basic)");
    FEATURES.put("reports_advanced", "Sales reports (advanced)");
    FEATURES.put("coupons", "Coupons");
    FEATURES.put("reservations", "Reservations");
    FEATURES.put("refunds", "Refund management");
    FEATURES.put("invoices", "PDF invoices");
    FEATURES.put("analytics_basic", "Customer analytics (basic)");
    FEATURES.put("analytics_advanced", "Customer analytics (advanced)");
    FEATURES.put("inventory", "Inventory");
    FEATURES.put("multi_kitchen", "Multiple kitchen stations");
    FEATURES.put("kitchen_reports", "Kitchen performance reports");
    FEATURES.put("multi_branch", "Multiple branches");
    FEATURES.put("priority_support", "Priority support");
  }

  static List<String> plus(List<String> base, String... more) {
    List<String> l = new ArrayList<>(base);
    l.addAll(Arrays.asList(more));
    return List.copyOf(l);
  }

  static final List<String> FREE_F = List.of("qr_ordering", "kitchen_panel", "loyalty", "feedback", "support",
      "reports_basic");
  static final List<String> BASIC_F = plus(FREE_F, "coupons", "reservations", "refunds", "invoices", "analytics_basic");
  static final List<String> PRO_F = plus(BASIC_F, "reports_advanced", "analytics_advanced", "inventory",
      "multi_kitchen", "kitchen_reports");
  static final List<String> ENT_F = plus(PRO_F, "multi_branch", "priority_support");

  public static final List<Plan> DEFAULTS = List.of(
      new Plan("FREE", "Free", 0, 0, 5, 25, 200, 50, FREE_F, "For trying DineQbit in a small restaurant"),
      new Plan("BASIC", "Basic", 499, 4990, 15, 100, 2000, 250, BASIC_F,
          "Offers, bookings and refunds for a single restaurant"),
      new Plan("PROFESSIONAL", "Professional", 999, 9990, 50, 500, 20000, 1024, PRO_F,
          "Advanced reports, stock and multiple kitchen stations"),
      new Plan("ENTERPRISE", "Enterprise", 1999, 19990, 50, -1, -1, 5120, ENT_F,
          "Everything, with branches and priority support"));

  public static volatile List<Plan> ALL = DEFAULTS;
  static final List<String> CORE = List.of("qr_ordering", "kitchen_panel", "support");

  /**
   * Checks and cleans plans edited in the Super Admin panel. Throws
   * IllegalArgumentException with a plain message.
   */
  public static List<Plan> clean(List<Plan> in) {
    if (in == null || in.size() != DEFAULTS.size())
      throw new IllegalArgumentException("Send all four plans");
    List<Plan> out = new ArrayList<>();
    for (int i = 0; i < DEFAULTS.size(); i++) {
      Plan p = null;
      for (Plan x : in)
        if (x != null && DEFAULTS.get(i).id().equals(x.id()))
          p = x;
      if (p == null)
        throw new IllegalArgumentException("Missing plan " + DEFAULTS.get(i).id());
      String name = p.name() == null ? "" : p.name().trim();
      if (name.isEmpty() || name.length() > 20)
        throw new IllegalArgumentException("Plan names need 1 to 20 characters");
      boolean free = "FREE".equals(p.id());
      int monthly = free ? 0 : p.monthly(), yearly = free ? 0 : p.yearly();
      if (monthly < 0 || yearly < 0 || monthly > 1_000_000 || yearly > 10_000_000)
        throw new IllegalArgumentException("Prices must be between 0 and 1,000,000");
      if (p.maxTables() < 1 || p.maxTables() > 50)
        throw new IllegalArgumentException("Tables must be between 1 and 50");
      if (p.maxMenu() != -1 && (p.maxMenu() < 1 || p.maxMenu() > 5000))
        throw new IllegalArgumentException("Dishes must be 1 to 5000, or -1 for unlimited");
      if (p.maxOrdersMonth() != -1 && (p.maxOrdersMonth() < 1 || p.maxOrdersMonth() > 1_000_000))
        throw new IllegalArgumentException("Monthly orders must be 1 to 1,000,000, or -1 for unlimited");
      if (p.storageMb() < 1 || p.storageMb() > 100_000)
        throw new IllegalArgumentException("Storage must be 1 to 100,000 MB");
      LinkedHashSet<String> f = new LinkedHashSet<>(CORE);
      if (p.features() != null)
        for (String k : p.features())
          if (FEATURES.containsKey(k))
            f.add(k);
      String tag = p.tagline() == null ? "" : p.tagline().trim();
      if (tag.length() > 100)
        tag = tag.substring(0, 100);
      List<String> ordered = new ArrayList<>();
      for (String k : FEATURES.keySet())
        if (f.contains(k))
          ordered.add(k);
      out.add(new Plan(p.id(), name, monthly, yearly, p.maxTables(), p.maxMenu(), p.maxOrdersMonth(), p.storageMb(),
          List.copyOf(ordered), tag));
    }
    return List.copyOf(out);
  }

  public static void update(List<Plan> plans) {
    ALL = plans;
  }

  public static Plan get(String id) {
    for (Plan p : ALL)
      if (p.id().equals(id))
        return p;
    return ALL.get(0);
  }

  public static boolean valid(String id) {
    for (Plan p : ALL)
      if (p.id().equals(id))
        return true;
    return false;
  }

  public static boolean has(String plan, String feature) {
    return get(plan).features().contains(feature);
  }

  public static String minPlanFor(String feature) {
    for (Plan p : ALL)
      if (p.features().contains(feature))
        return p.id();
    return "ENTERPRISE";
  }
}
