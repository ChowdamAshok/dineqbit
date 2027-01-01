package com.dineqbit;

import java.time.*;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * Works out which plan a restaurant is really on right now (an expired paid
 * plan falls back to Free) and what that plan allows.
 */
@Service
public class PlanService {
  public record Eff(String planId, Plans.Plan plan, String storedPlan, String status, Instant expiresAt, long daysLeft,
      String cycle) {
  }

  final SubRepo subs;
  final RestRepo rests;
  final ConcurrentHashMap<Long, Object[]> cache = new ConcurrentHashMap<>();

  public PlanService(SubRepo s, RestRepo r) {
    subs = s;
    rests = r;
  }

  public Eff eff(Long rid) {
    Object[] c = cache.get(rid);
    if (c != null && (Long) c[0] > System.currentTimeMillis())
      return (Eff) c[1];
    M.Subscription s = subs.findByRestaurantId(rid);
    Instant now = Instant.now();
    String stored = s == null ? "FREE" : s.plan;
    Instant exp = s == null ? null : s.expiresAt;
    boolean expired = !"FREE".equals(stored) && exp != null && exp.isBefore(now);
    String planId = expired ? "FREE" : stored;
    long days = exp == null ? -1 : Duration.between(now, exp).toDays();
    String status = "FREE".equals(stored) ? "FREE" : expired ? "EXPIRED" : (days <= 7 ? "EXPIRING" : "ACTIVE");
    Eff e = new Eff(planId, Plans.get(planId), stored, status, exp, days, s == null ? "MONTHLY" : s.cycle);
    cache.put(rid, new Object[] { System.currentTimeMillis() + 20_000, e });
    return e;
  }

  public boolean has(Long rid, String feature) {
    return eff(rid).plan().features().contains(feature);
  }

  public void need(Long rid, String feature) {
    if (has(rid, feature))
      return;
    Eff e = eff(rid);
    Plans.Plan need = Plans.get(Plans.minPlanFor(feature));
    String lead = "EXPIRED".equals(e.status()) ? "Your " + Plans.get(e.storedPlan()).name() + " plan has expired. "
        : "";
    throw new ResponseStatusException(HttpStatus.FORBIDDEN, lead + Plans.FEATURES.getOrDefault(feature, feature)
        + " is not included in the " + e.plan().name() + " plan. Upgrade to " + need.name() + " to use it.");
  }

  public void clear(Long rid) {
    cache.remove(rid);
  }

  public void clearAll() {
    cache.clear();
  }

  /** Makes sure every restaurant has a subscription row. */
  public M.Subscription ensure(Long rid, String plan, String cycle, Instant expires) {
    M.Subscription s = subs.findByRestaurantId(rid);
    if (s == null) {
      s = new M.Subscription();
      s.restaurantId = rid;
    }
    s.plan = plan;
    s.cycle = cycle;
    s.expiresAt = expires;
    s.updatedAt = Instant.now();
    s = subs.save(s);
    clear(rid);
    return s;
  }

  public static Instant addPeriod(Instant from, String cycle) {
    ZonedDateTime z = from.atZone(ZoneOffset.UTC);
    return ("YEARLY".equals(cycle) ? z.plusYears(1) : z.plusMonths(1)).toInstant();
  }
}
