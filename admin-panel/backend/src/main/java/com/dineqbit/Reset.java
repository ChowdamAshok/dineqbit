package com.dineqbit;

import com.dineqbit.App.*;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;

/**
 * "Forgot password": a 6-digit code (valid 15 minutes, 5 tries) is emailed,
 * then the person sets a new password. Works for guests and for staff / admins
 * / the platform owner.
 */
@RestController
@RequestMapping("/api/password")
public class Reset {
  static final Logger log = LoggerFactory.getLogger(Reset.class);
  final App.Api api;
  final ResetRepo resets;
  final StaffRepo staff;
  final CustRepo custs;
  final Mailer mail;
  final Platform pf;
  final BCryptPasswordEncoder enc = new BCryptPasswordEncoder();
  final SecureRandom rnd = new SecureRandom();

  public Reset(App.Api api, ResetRepo resets, StaffRepo staff, CustRepo custs, Mailer mail, Platform pf) {
    this.api = api;
    this.resets = resets;
    this.staff = staff;
    this.custs = custs;
    this.mail = mail;
    this.pf = pf;
  }

  Map<String, Object> scopeInfo(String scope, String email) {
    Map<String, Object> m = new HashMap<>();
    if ("CUSTOMER".equals(scope)) {
      Restaurant r = api.rest();
      Customer c = custs.findByRestaurantIdAndEmail(r.id, email);
      m.put("rid", r.id);
      m.put("exists", c != null);
      m.put("cust", c);
      m.put("place", r.name);
    } else {
      StaffUser u = staff.findByEmail(email);
      m.put("rid", null);
      m.put("exists", u != null && !(u.restaurantId != null && !api.restById(u.restaurantId).active));
      m.put("staff", u);
      m.put("place", "DineQbit");
    }
    return m;
  }

  @PostMapping("/forgot")
  Map<String, Object> forgot(@RequestBody Map<String, String> b) {
    String scope = "CUSTOMER".equals(b.get("scope")) ? "CUSTOMER" : "STAFF",
        email = b.getOrDefault("email", "").trim().toLowerCase();
    if (!email.contains("@"))
      throw api.bad("Enter the email you signed up with");
    Map<String, Object> info = scopeInfo(scope, email);
    boolean on = mail.enabled(), dev = !on && !pf.prod();
    if (Boolean.TRUE.equals(info.get("exists")) && (on || dev)) {
      String code = String.format("%06d", rnd.nextInt(1_000_000));
      resets.deleteAll(resets.findByScopeAndEmail(scope, email));
      M.PasswordReset r = new M.PasswordReset();
      r.scope = scope;
      r.email = email;
      r.restaurantId = (Long) info.get("rid");
      r.codeHash = enc.encode(code);
      r.expiresAt = Instant.now().plusSeconds(900);
      resets.save(r);
      if (on)
        mail.send(email, "Your " + info.get("place") + " password reset code", "Your password reset code is " + code
            + "\n\nIt works for 15 minutes. If you did not ask for this, you can ignore this email - your password has not changed.");
      else
        log.warn("[DEV ONLY] Password reset code for {} is {} (email is not set up, so it is shown here)", email, code);
      pf.audit("PASSWORD_FORGOT", email, scope, (Long) info.get("rid"),
          on ? "Code emailed" : "Code written to the server log (dev)");
    }
    Map<String, Object> out = new LinkedHashMap<>();
    out.put("ok", true);
    out.put("emailEnabled", on);
    out.put("dev", dev);
    return out;
  }

  @PostMapping("/reset")
  Map<String, Object> reset(@RequestBody Map<String, String> b) {
    String scope = "CUSTOMER".equals(b.get("scope")) ? "CUSTOMER" : "STAFF",
        email = b.getOrDefault("email", "").trim().toLowerCase(), code = b.getOrDefault("code", "").trim(),
        pw = b.getOrDefault("password", "");
    if (pw.length() < 8)
      throw api.bad("Choose a password of 8 or more characters");
    String key = "pr|" + pf.lockKey(email);
    pf.checkLock(key);
    Map<String, Object> info = scopeInfo(scope, email);
    Long rid = (Long) info.get("rid");
    M.PasswordReset r = null;
    for (M.PasswordReset x : resets.findByScopeAndEmail(scope, email))
      if (Objects.equals(x.restaurantId, rid))
        r = x;
    if (r == null || r.expiresAt.isBefore(Instant.now()) || r.attempts >= 5 || !enc.matches(code, r.codeHash)) {
      if (r != null) {
        r.attempts++;
        resets.save(r);
      }
      pf.failed(key);
      throw api.bad("That code is wrong or has expired. Ask for a new one.");
    }
    pf.ok(key);
    if ("CUSTOMER".equals(scope)) {
      Customer c = (Customer) info.get("cust");
      c.pwHash = enc.encode(pw);
      c.token = UUID.randomUUID().toString();
      custs.save(c);
    } else {
      StaffUser u = (StaffUser) info.get("staff");
      u.pwHash = enc.encode(pw);
      u.pwChangedAt = Instant.now();
      staff.save(u);
      api.staffCache.clear();
    }
    resets.delete(r);
    pf.audit("PASSWORD_RESET_SELF", email, scope, rid, "Password changed with an emailed code");
    return Map.of("ok", true);
  }
  /** Platform owner: send a test email and see exactly why it fails. */
  @PostMapping("/test-email")
  Map<String, Object> testEmail(@RequestHeader(value = "Authorization", required = false) String k, @RequestBody Map<String, String> b) {
    api.sup(k);
    if (!mail.enabled())
      throw api.bad("Email is not set up: add SPRING_MAIL_HOST, SPRING_MAIL_PORT, SPRING_MAIL_USERNAME, SPRING_MAIL_PASSWORD and APP_MAIL_FROM");
    if (!mail.send(b.getOrDefault("to", "").trim(), "DineQbit test email", "Email is working."))
      throw api.bad("Sending failed: " + mail.lastError);
    return Map.of("ok", true);
  }
}
