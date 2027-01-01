package com.dineqbit;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Per-IP limits on what strangers can reach: stops password guessing and
 * order/request spam. Limits are per minute.
 */
@Component
public class RateLimit extends OncePerRequestFilter {
  static class Win {
    long start;
    int n;
  }

  final ConcurrentHashMap<String, Win> wins = new ConcurrentHashMap<>();
  final Platform pf;

  public RateLimit(Platform pf) {
    this.pf = pf;
  }

  // sensitive POSTs: strict. Other API calls: generous, because a whole
  // restaurant can share one Wi-Fi address.
  int limitFor(HttpServletRequest q) {
    String p = q.getRequestURI();
    if (!p.startsWith("/api/") || "OPTIONS".equals(q.getMethod()) || p.equals("/api/health") || p.equals("/api/stream"))
      return 0;
    if ("POST".equals(q.getMethod())) {
      if (p.endsWith("/login") || p.endsWith("/signup") || p.endsWith("/register") || p.endsWith("/reset-password")
          || p.equals("/api/customers/me/delete") || p.equals("/api/reservations/request")
          || p.startsWith("/api/password/"))
        return 20;
      if (p.equals("/api/orders") || p.equals("/api/orders/cancel") || p.equals("/api/coupons/validate")
          || p.equals("/api/requests") || p.equals("/api/feedback") || p.startsWith("/api/rooms"))
        return 120;
    }
    return 6000;
  }

  /**
   * Behind Render's proxy the socket address is the proxy, so use the header it
   * sets for the real visitor.
   */
  String visitor(HttpServletRequest q) {
    String ip = pf.prod() ? q.getHeader("CF-Connecting-IP") : null;
    return ip == null || ip.isBlank() ? q.getRemoteAddr() : ip.trim();
  }

  @Override
  protected void doFilterInternal(HttpServletRequest q, HttpServletResponse r, FilterChain c)
      throws ServletException, IOException {
    int lim = limitFor(q);
    if (lim > 0) {
      String key = visitor(q) + "|" + lim;
      long now = System.currentTimeMillis();
      Win w = wins.computeIfAbsent(key, k -> new Win());
      boolean blocked;
      synchronized (w) {
        if (now - w.start > 60_000) {
          w.start = now;
          w.n = 0;
        }
        blocked = ++w.n > lim;
      }
      if (wins.size() > 20000)
        wins.clear();
      if (blocked) {
        r.setStatus(429);
        String og = q.getHeader("Origin");
        if (og != null && pf.originAllowed(og)) {
          r.setHeader("Access-Control-Allow-Origin", og);
          r.setHeader("Vary", "Origin");
        }
        r.setContentType("application/json");
        r.getWriter().write("{\"message\":\"Too many attempts - please wait a minute and try again\"}");
        return;
      }
    }
    c.doFilter(q, r);
  }
}
