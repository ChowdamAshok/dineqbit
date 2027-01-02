package com.dineqbit;

import com.dineqbit.App.Customer;
import java.time.*;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Streak and birthday rules. */
@Component
public class Rewards {
  static final int KEEP = 4;
  private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
  /** Published when the kitchen finishes an order. */
  public record Ready(Long restaurantId, Long customerId, Long orderId) {}
  private final java.util.Set<Long> told = java.util.concurrent.ConcurrentHashMap.newKeySet();
  @org.springframework.beans.factory.annotation.Autowired App.Api api;

  @org.springframework.context.event.EventListener
  public void ready(Ready e) {
    if (e.customerId() == null || !told.add(e.orderId())) return;
    for (PushSub s : subs.findByRestaurantId(e.restaurantId()))
      if (e.customerId().equals(s.customerId)) quietly(s, "Your food is ready 🍽️", "Order #" + e.orderId() + " is ready. Enjoy your meal!");
  }

  @Scheduled(cron = "0 30 12 * * *", zone = "Asia/Kolkata")
  public void lunch() { meal("Lunch time 🍛", false); }

  @Scheduled(cron = "0 30 19 * * *", zone = "Asia/Kolkata")
  public void dinner() { meal("Dinner time 🍽️", true); }

  /** Only for restaurants that switched meal reminders on. At dinner, people with a streak hear about it. */
  private void meal(String title, boolean streak) {
    for (PushSub s : subs.findAll()) {
      var r = api.restById(s.restaurantId);
      if (r == null || !r.active || !Boolean.TRUE.equals(r.mealReminders)) continue;
      Customer c = s.customerId == null ? null : custs.findById(s.customerId).orElse(null);
      int n = c == null || c.deletedAt != null ? 0 : stamps(c);
      String text = streak && n > 0 && !today().toString().equals(c.lastStampDay)
          ? "Keep your streak 🔥 You have " + n + " visit days at " + r.name + "."
          : "Feeling hungry? Fresh food is waiting at " + r.name + ".";
      quietly(s, title, text);
    }
  }

  private void quietly(PushSub s, String title, String body) {
    try { push.deliver(s, title, body); } catch (Exception e) { /* a lost reminder is not worth an error */ }
  }

  private final CustRepo custs;
  private final PushRepo subs;
  private final Push push;

  Rewards(CustRepo custs, PushRepo subs, Push push) {
    this.custs = custs;
    this.subs = subs;
    this.push = push;
  }

  static LocalDate today() {
    return LocalDate.now(IST);
  }

  /** Missed days never reset a streak. Fewer than 4 lapse when a new month starts; 4 or more are kept. */
  static int stamps(Customer c) {
    if (c.stamps == null || c.lastStampDay == null) return 0;
    boolean thisMonth = c.lastStampDay.startsWith(YearMonth.from(today()).toString());
    return !thisMonth && c.stamps < KEEP ? 0 : c.stamps;
  }

  /** True on the birthday, once a year, if the date was saved at least 7 days earlier. */
  static boolean birthdayToday(Customer c) {
    if (c.birthday == null || c.birthdaySetOn == null) return false;
    LocalDate now = today();
    return MonthDay.from(LocalDate.parse(c.birthday)).atYear(now.getYear()).equals(now)
        && !LocalDate.parse(c.birthdaySetOn).isAfter(now.minusDays(7))
        && (c.birthdayUsed == null || c.birthdayUsed != now.getYear());
  }

  /** Last three days of the month, 6 pm: remind people who are about to lose a small streak. Needs an awake server. */
  @Scheduled(cron = "0 0 18 * * *", zone = "Asia/Kolkata")
  public void remind() {
    LocalDate now = today();
    if (now.getDayOfMonth() < now.lengthOfMonth() - 2) return;
    String month = YearMonth.from(now).toString();
    for (PushSub s : subs.findAll()) {
      if (s.customerId == null) continue;
      Customer c = custs.findById(s.customerId).orElse(null);
      int n = c == null || c.deletedAt != null ? 0 : stamps(c);
      if (n < 1 || n >= KEEP || (month + s.id).equals(s.reminded)) continue;
      try {
        push.deliver(s, "Your streak ends this month 🔥",
            "Hi " + c.name + ", you have " + n + " of " + KEEP + " visits. Visit " + (KEEP - n) + " more time(s) or you will lose it.");
        s.reminded = month + s.id;
        subs.save(s);
      } catch (Exception e) {
        // try again tomorrow
      }
    }
  }
}
