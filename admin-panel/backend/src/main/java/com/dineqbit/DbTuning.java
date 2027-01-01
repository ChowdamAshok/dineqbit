package com.dineqbit;

import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * On start-up: adds the database indexes the busy queries rely on, and gives
 * restaurants that existed before plans a 30-day Professional trial.
 */
@Component
public class DbTuning implements CommandLineRunner {
  static final Logger log = LoggerFactory.getLogger(DbTuning.class);
  final JdbcTemplate jdbc;
  final RestRepo rests;
  final SubRepo subs;
  final PlanService plans;
  final TenantViews tv;

  public DbTuning(JdbcTemplate j, RestRepo r, SubRepo s, PlanService p, TenantViews tv) {
    jdbc = j;
    rests = r;
    subs = s;
    plans = p;
    this.tv = tv;
  }

  static final String[] INDEXES = {
      "CREATE INDEX IF NOT EXISTS ix_orders_rest_created ON orders (restaurant_id, created_at DESC)",
      "CREATE INDEX IF NOT EXISTS ix_orders_rest_status ON orders (restaurant_id, status)",
      "CREATE INDEX IF NOT EXISTS ix_orders_customer ON orders (customer_id)",
      "CREATE INDEX IF NOT EXISTS ix_orders_ready ON orders (restaurant_id, ready_at)",
      "CREATE INDEX IF NOT EXISTS ix_ord_items_ord ON ord_items (ord_id)",
      "CREATE INDEX IF NOT EXISTS ix_orders_items_ord ON orders_items (ord_id)",
      "CREATE INDEX IF NOT EXISTS ix_menu_rest ON menu_items (restaurant_id)",
      "CREATE INDEX IF NOT EXISTS ix_customers_rest_email ON customers (restaurant_id, email)",
      "CREATE INDEX IF NOT EXISTS ix_customers_token ON customers (token)",
      "CREATE INDEX IF NOT EXISTS ix_staff_rest ON staff_users (restaurant_id)",
      "CREATE INDEX IF NOT EXISTS ix_feedback_rest_item ON feedback (restaurant_id, menu_item_id)",
      "CREATE INDEX IF NOT EXISTS ix_feedback_order ON feedback (order_id)",
      "CREATE INDEX IF NOT EXISTS ix_promos_rest ON promos (restaurant_id)",
      "CREATE INDEX IF NOT EXISTS ix_req_rest_done ON service_requests (restaurant_id, done)",
      "CREATE INDEX IF NOT EXISTS ix_coupons_rest ON coupons (restaurant_id)",
      "CREATE INDEX IF NOT EXISTS ix_resv_rest_slot ON reservations (restaurant_id, slot_date)",
      "CREATE INDEX IF NOT EXISTS ix_refunds_rest ON refunds (restaurant_id)",
      "CREATE INDEX IF NOT EXISTS ix_refunds_order ON refunds (order_id)",
      "CREATE INDEX IF NOT EXISTS ix_tickets_rest ON tickets (restaurant_id)",
      "CREATE INDEX IF NOT EXISTS ix_tickets_updated ON tickets (updated_at DESC)",
      "CREATE INDEX IF NOT EXISTS ix_ticket_msgs_ticket ON ticket_msgs (ticket_id)",
      "CREATE INDEX IF NOT EXISTS ix_inventory_rest ON inventory_items (restaurant_id)",
      "CREATE INDEX IF NOT EXISTS ix_audit_ts ON audit_log (ts DESC)",
      "CREATE INDEX IF NOT EXISTS ix_audit_action ON audit_log (action, ts)"
  };

  @Override
  public void run(String... args) {
    int ok = 0;
    // An older version made customer emails unique across ALL restaurants. Emails
    // only need to be unique inside one restaurant.
    try {
      jdbc.execute(
          "DO $$ DECLARE r record; BEGIN FOR r IN SELECT c.conname FROM pg_constraint c JOIN pg_class t ON t.oid = c.conrelid JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(c.conkey) WHERE t.relname = 'customers' AND c.contype = 'u' AND a.attname = 'email' AND array_length(c.conkey, 1) = 1 LOOP EXECUTE 'ALTER TABLE customers DROP CONSTRAINT ' || quote_ident(r.conname); END LOOP; END $$");
    } catch (Exception e) {
      log.warn("Could not relax the customer email rule: {}", e.getMessage());
    }
    try {
      jdbc.execute("CREATE UNIQUE INDEX IF NOT EXISTS ux_customers_rest_email ON customers (restaurant_id, email)");
    } catch (Exception e) {
      log.warn("Customer email index skipped: {}", e.getMessage());
    }
    for (String s : INDEXES) {
      try {
        jdbc.execute(s);
        ok++;
      } catch (Exception e) {
        log.debug("Index skipped ({}): {}", s, e.getMessage());
      }
    }
    log.info("Database indexes ready ({} of {} applied or already present)", ok, INDEXES.length);
    try {
      int n = 0;
      for (App.Restaurant r : rests.findAll())
        if (subs.findByRestaurantId(r.id) == null) {
          plans.ensure(r.id, "PROFESSIONAL", "MONTHLY", Instant.now().plusSeconds(30L * 86400));
          n++;
        }
      if (n > 0)
        log.info(
            "{} existing restaurant(s) were given a 30-day Professional trial. Change plans in the Super Admin panel.",
            n);
    } catch (Exception e) {
      log.warn("Could not create starter subscriptions: {}", e.getMessage());
    }
    try {
      for (App.Restaurant r : rests.findAll())
        tv.build(r.id, r.code);
      log.info("Per-restaurant database views are ready (schema r_<code>)");
    } catch (Exception e) {
      log.warn("Per-restaurant views skipped: {}", e.getMessage());
    }
  }
}
