package com.dineqbit;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Per-IP limits on what strangers can reach: stops password guessing and order/request spam. Limits are per minute. */
@Component
public class RateLimit extends OncePerRequestFilter {
  static class Win { long start; int n; }
  final ConcurrentHashMap<String, Win> wins = new ConcurrentHashMap<>();
  final Platform pf;
  public RateLimit(Platform pf) { this.pf = pf; }

  int limitFor(HttpServletRequest q) {
    if (!"POST".equals(q.getMethod())) return 0;
    String p = q.getRequestURI();
    if (p.endsWith("/login") || p.endsWith("/signup") || p.endsWith("/register") || p.endsWith("/reset-password") || p.equals("/api/reservations/request") || p.startsWith("/api/password/")) return 20;
    if (p.equals("/api/orders") || p.equals("/api/orders/cancel") || p.equals("/api/coupons/validate") || p.equals("/api/requests") || p.equals("/api/feedback") || p.startsWith("/api/rooms")) return 120;
    return 0;
  }

  @Override protected void doFilterInternal(HttpServletRequest q, HttpServletResponse r, FilterChain c) throws ServletException, IOException {
    int lim = limitFor(q);
    if (lim > 0) {
      String key = q.getRemoteAddr() + "|" + (lim == 20 ? "auth" : "write"); long now = System.currentTimeMillis();
      Win w = wins.computeIfAbsent(key, k -> new Win()); boolean blocked;
      synchronized (w) { if (now - w.start > 60_000) { w.start = now; w.n = 0; } blocked = ++w.n > lim; }
      if (wins.size() > 20000) wins.clear();
      if (blocked) { r.setStatus(429); String og = q.getHeader("Origin"); if (og != null && pf.originAllowed(og)) { r.setHeader("Access-Control-Allow-Origin", og); r.setHeader("Vary", "Origin"); } r.setContentType("application/json"); r.getWriter().write("{\"message\":\"Too many attempts - please wait a minute and try again\"}"); return; }
    }
    c.doFilter(q, r);
  }
}
