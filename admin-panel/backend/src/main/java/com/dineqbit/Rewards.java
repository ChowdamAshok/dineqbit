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
