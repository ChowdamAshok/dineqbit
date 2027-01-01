package com.dineqbit;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.nio.charset.StandardCharsets;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Strict CORS (only the origins you list in CORS_ORIGINS) and the platform-wide
 * maintenance switch.
 */
@Configuration
public class Web implements WebMvcConfigurer {
  final Platform pf;

  public Web(Platform pf) {
    this.pf = pf;
  }

  @Override
  public void addCorsMappings(CorsRegistry r) {
    r.addMapping("/**").allowedOriginPatterns(pf.origins().toArray(new String[0]))
        .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
        .allowedHeaders("Authorization", "Content-Type", "X-Restaurant", "X-Customer-Token").maxAge(3600);
  }

  /**
   * While maintenance mode is on, only the platform owner (and health/status
   * checks) can use the API.
   */
  @Override
  public void addInterceptors(InterceptorRegistry r) {
    r.addInterceptor(new HandlerInterceptor() {
      @Override
      public boolean preHandle(HttpServletRequest q, HttpServletResponse s, Object h) throws Exception {
        if (!pf.maintenance || "OPTIONS".equals(q.getMethod()))
          return true;
        String p = q.getRequestURI();
        if (!p.startsWith("/api/") || p.equals("/api/health") || p.equals("/api/status") || p.equals("/api/staff/login")
            || p.startsWith("/api/platform/"))
          return true;
        String msg = pf.maintenanceMessage == null || pf.maintenanceMessage.isBlank()
            ? "DineQbit is down for scheduled maintenance. Please try again shortly."
            : pf.maintenanceMessage;
        s.setStatus(503);
        s.setContentType("application/json");
        s.setCharacterEncoding("UTF-8");
        s.setHeader("Retry-After", "300");
        s.getOutputStream().write(
            ("{\"maintenance\":true,\"message\":" + com.fasterxml.jackson.databind.node.TextNode.valueOf(msg) + "}")
                .getBytes(StandardCharsets.UTF_8));
        return false;
      }
    });
  }
}
