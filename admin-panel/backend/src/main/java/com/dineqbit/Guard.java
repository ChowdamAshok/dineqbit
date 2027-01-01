package com.dineqbit;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Outermost filter: security headers, request-size cap, and one access-log line
 * per API call (never the query string or any token).
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
public class Guard extends OncePerRequestFilter {
  static final Logger access = LoggerFactory.getLogger("access");
  final Platform pf;
  @Value("${app.jwt-secret}")
  String secret;

  public Guard(Platform pf) {
    this.pf = pf;
  }

  @Override
  protected void doFilterInternal(HttpServletRequest q, HttpServletResponse r, FilterChain c)
      throws ServletException, IOException {
    long t0 = System.nanoTime();
    String p = q.getRequestURI(), m = q.getMethod();
    r.setHeader("X-Content-Type-Options", "nosniff");
    r.setHeader("X-Frame-Options", "DENY");
    r.setHeader("Referrer-Policy", "no-referrer");
    r.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    if (p.startsWith("/api/") && !p.equals("/api/stream"))
      r.setHeader("Cache-Control", "no-store");
    if (q.isSecure() || "https".equalsIgnoreCase(q.getHeader("X-Forwarded-Proto")))
      r.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    try {
      if (("POST".equals(m) || "PUT".equals(m) || "PATCH".equals(m)) && q.getContentLengthLong() > 262_144) {
        r.setStatus(413);
        r.setContentType("application/json");
        r.getWriter().write("{\"message\":\"Request is too large\"}");
        return;
      }
      c.doFilter(q, r);
    } finally {
      long ms = (System.nanoTime() - t0) / 1_000_000;
      int st = r.getStatus();
      pf.record(m, p, st, ms);
      if (p.startsWith("/api/") && !p.equals("/api/health")
          && !(p.startsWith("/api/ludo/") && st < 400 && ms <= 1000)) { // ludo polls every second: log only problems
        String who = "-";
        String a = q.getHeader("Authorization");
        if (a != null && a.startsWith("Bearer ")) {
          Map<String, Object> cl = Jwt.verify(secret, a.substring(7));
          if (cl != null)
            who = cl.get("role") + "#" + cl.get("sub");
        }
        String line = m + " " + p + " " + st + " " + ms + "ms ip=" + q.getRemoteAddr() + " user=" + who;
        if (st >= 500)
          access.error(line);
        else if (st >= 400 || ms > 1000)
          access.warn(line);
        else
          access.info(line);
      }
    }
  }
}
