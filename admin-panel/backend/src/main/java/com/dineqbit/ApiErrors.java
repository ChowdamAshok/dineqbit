package com.dineqbit;

import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Turns database errors into short, friendly messages (never raw SQL). */
@RestControllerAdvice
public class ApiErrors {
  static final Logger log = LoggerFactory.getLogger(ApiErrors.class);

  /**
   * The database is waking up, out of connections or unreachable: say so calmly
   * and let the app retry by itself.
   */
  @ExceptionHandler({ DataAccessException.class, org.springframework.transaction.TransactionException.class,
      jakarta.persistence.PersistenceException.class })
  ResponseEntity<Map<String, Object>> dbDown(Exception e) {
    log.error("Database problem: {}", e.getMessage());
    return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).header("Retry-After", "3").body(Map.of("message",
        "We couldn't reach the database just now. Please try again in a few seconds.", "retry", true));
  }

  @ExceptionHandler(DataIntegrityViolationException.class)
  ResponseEntity<Map<String, Object>> conflict(DataIntegrityViolationException e) {
    log.warn("Data conflict: {}", e.getMostSpecificCause().getMessage());
    String m = String.valueOf(e.getMostSpecificCause().getMessage());
    String msg = m.contains("email") ? "That email is already registered. Please log in instead."
        : "That already exists. Please check and try again.";
    return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", msg));
  }
}
