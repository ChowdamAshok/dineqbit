package com.dineqbit;

import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Older databases have a short settings.val column, which is too small for
 * saved plans.
 */
@Component
public class Fix implements CommandLineRunner {
  private final JdbcTemplate db;

  public Fix(JdbcTemplate db) {
    this.db = db;
  }

  public void run(String... args) {
    try {
      db.execute("ALTER TABLE settings ALTER COLUMN val TYPE text");
    } catch (Exception e) {
      System.out.println("settings.val not changed: " + e.getMessage());
    }
  }
}
