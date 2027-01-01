package com.dineqbit;

import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Gives every restaurant its own set of tables you can open by its code: schema
 * r_<code> holding live views such as
 * r_abcd.orders, r_abcd.menu_items, r_abcd.customers ... Each view shows only
 * that restaurant's rows, and (WITH CHECK OPTION)
 * only lets you insert or update rows for that same restaurant. The app itself
 * keeps using the shared tables.
 */
@Component
public class TenantViews {
  static final Logger log = LoggerFactory.getLogger(TenantViews.class);
  static final List<String> TABLES = List.of("orders", "menu_items", "customers", "feedback", "promos",
      "service_requests", "coupons", "reservations", "refunds", "tickets", "ticket_msgs", "inventory_items",
      "sub_payments", "subscriptions", "staff_users");
  final JdbcTemplate jdbc;

  public TenantViews(JdbcTemplate j) {
    jdbc = j;
  }

  public static String schemaOf(String code) {
    return "r_" + (code == null ? "x" : code.toLowerCase().replaceAll("[^a-z0-9]", ""));
  }

  public void build(Long rid, String code) {
    String s = schemaOf(code);
    if (!s.matches("r_[a-z0-9]{1,20}"))
      return;
    try {
      jdbc.execute("CREATE SCHEMA IF NOT EXISTS " + s);
    } catch (Exception e) {
      log.warn("Schema {} not created: {}", s, e.getMessage());
      return;
    }
    for (String t : TABLES) {
      String body = " AS SELECT * FROM public." + t + " WHERE restaurant_id = " + Long.valueOf(rid)
          + " WITH CHECK OPTION";
      try {
        jdbc.execute("CREATE OR REPLACE VIEW " + s + "." + t + body);
      } catch (Exception e) {
        try {
          jdbc.execute("DROP VIEW IF EXISTS " + s + "." + t);
          jdbc.execute("CREATE VIEW " + s + "." + t + body);
        } catch (Exception e2) {
          log.debug("View {}.{} skipped: {}", s, t, e2.getMessage());
        }
      }
    }
    try { // the dishes inside each order (read-only)
      List<String> tbl = jdbc.queryForList(
          "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('ord_items','orders_items')",
          String.class);
      if (!tbl.isEmpty())
        jdbc.execute("CREATE OR REPLACE VIEW " + s + ".order_items AS SELECT i.* FROM public." + tbl.get(0)
            + " i JOIN public.orders o ON o.id = i.ord_id WHERE o.restaurant_id = " + Long.valueOf(rid));
    } catch (Exception e) {
      log.debug("order_items view skipped: {}", e.getMessage());
    }
  }
}
