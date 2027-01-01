package com.dineqbit;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;

/**
 * Checks a coupon code against an order and works out the discount. Used both
 * by the "apply coupon" button and when the order is placed.
 */
@Component
public class Coupons {
  public record Hit(M.Coupon coupon, double discount) {
  }

  final CouponRepo repo;
  final OrdRepo orders;
  final PlanService plans;

  public Coupons(CouponRepo r, OrdRepo o, PlanService p) {
    repo = r;
    orders = o;
    plans = p;
  }

  static ResponseStatusException bad(String m) {
    return new ResponseStatusException(HttpStatus.BAD_REQUEST, m);
  }

  public static String norm(String c) {
    return c == null ? "" : c.trim().toUpperCase().replaceAll("[^A-Z0-9]", "");
  }

  public Hit check(Long rid, String code, double subtotal, App.Customer cu) {
    if (!plans.has(rid, "coupons"))
      throw bad("Coupons are not available at this restaurant");
    M.Coupon c = repo.findByRestaurantIdAndCodeIgnoreCase(rid, norm(code));
    if (c == null || !c.active)
      throw bad("That coupon code isn't valid");
    Instant now = Instant.now();
    if (c.startsAt != null && now.isBefore(c.startsAt))
      throw bad("This coupon is not active yet");
    if (c.expiresAt != null && now.isAfter(c.expiresAt))
      throw bad("This coupon has expired");
    if (c.usageLimit != null && c.usedCount != null && c.usedCount >= c.usageLimit)
      throw bad("This coupon has been fully redeemed");
    if (c.minOrder != null && c.minOrder > 0 && subtotal < c.minOrder)
      throw bad("Add \u20B9" + (long) Math.ceil(c.minOrder - subtotal)
          + " more to use this coupon (minimum order \u20B9" + Math.round(c.minOrder) + ")");
    if (c.perCustomer != null && c.perCustomer > 0) {
      if (cu == null)
        throw bad("Log in to use this coupon");
      if (orders.countByCustomerIdAndCouponCodeAndStatusNot(cu.id, c.code, "CANCELLED") >= c.perCustomer)
        throw bad("You have already used this coupon");
    }
    double d = "FLAT".equals(c.kind) ? c.amount : subtotal * c.amount / 100.0;
    if (c.maxDiscount != null && c.maxDiscount > 0)
      d = Math.min(d, c.maxDiscount);
    d = Math.round(Math.min(d, subtotal));
    if (d <= 0)
      throw bad("This coupon doesn't apply to your order");
    return new Hit(c, d);
  }
}
