package com.dineqbit;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Data models for the platform features added around App.java: coupons,
 * reservations, refunds, support, plans, audit trail and backups.
 */
public final class M {
  private M() {
  }

  @Entity
  @Table(name = "coupons")
  public static class Coupon {
    @Id
    @GeneratedValue
    public Long id;
    public Long restaurantId;
    public String code, title, kind = "PERCENT";
    public double amount;
    public Double minOrder, maxDiscount;
    public Integer usageLimit, perCustomer;
    public Integer usedCount = 0;
    public Instant startsAt, expiresAt;
    public boolean active = true, visible = true;
    public Instant createdAt = Instant.now();
  }

  @Entity
  @Table(name = "reservations")
  public static class Reservation {
    @Id
    @GeneratedValue
    public Long id;
    public Long restaurantId;
    public String customerName, phone, slotDate, slotTime, status = "PENDING", note, source = "ADMIN";
    public int partySize = 2;
    public Integer tableNo;
    public Instant createdAt = Instant.now(), updatedAt = Instant.now();
  }

  @Entity
  @Table(name = "refunds")
  public static class Refund {
    @Id
    @GeneratedValue
    public Long id;
    public Long restaurantId, orderId;
    public double amount;
    public String reason, status = "REQUESTED", method, note, requestedBy = "ADMIN";
    public Instant createdAt = Instant.now(), processedAt;
  }

  @Entity
  @Table(name = "tickets")
  public static class Ticket {
    @Id
    @GeneratedValue
    public Long id;
    public Long restaurantId;
    public String restaurantName, subject, category = "GENERAL", priority = "NORMAL", status = "OPEN", createdBy,
        lastReplyBy = "RESTAURANT";
    public Instant createdAt = Instant.now(), updatedAt = Instant.now();
  }

  @Entity
  @Table(name = "ticket_msgs")
  public static class TicketMsg {
    @Id
    @GeneratedValue
    public Long id;
    public Long ticketId, restaurantId;
    public String author, authorName;
    @Column(length = 2000)
    public String body;
    public Instant createdAt = Instant.now();
  }

  @Entity
  @Table(name = "inventory_items")
  public static class InventoryItem {
    @Id
    @GeneratedValue
    public Long id;
    public Long restaurantId;
    public String name, unit = "kg", supplier;
    public double quantity, lowAt;
    public Double costPerUnit;
    public Instant updatedAt = Instant.now();
  }

  @Entity
  @Table(name = "subscriptions")
  public static class Subscription {
    @Id
    @GeneratedValue
    public Long id;
    @Column(unique = true)
    public Long restaurantId;
    public String plan = "FREE", cycle = "MONTHLY";
    public Instant startedAt = Instant.now(), expiresAt;
    public boolean autoRenew;
    @Column(length = 500)
    public String notes;
    public Instant updatedAt = Instant.now();
  }

  @Entity
  @Table(name = "sub_payments")
  public static class SubPayment {
    @Id
    @GeneratedValue
    public Long id;
    public Long restaurantId;
    public String plan, cycle, method = "MANUAL", reference, recordedBy;
    public double amount;
    public Instant periodStart, periodEnd, createdAt = Instant.now();
  }

  @Entity
  @Table(name = "settings")
  public static class Setting {
    @Id
    public String id;
    @Column(length = 2000)
    public String val;
  }

  @Entity
  @Table(name = "audit_log")
  public static class AuditLog {
    @Id
    @GeneratedValue
    public Long id;
    public Instant ts = Instant.now();
    public String actor, role, action, ip;
    public Long restaurantId;
    @Column(length = 500)
    public String detail;
  }

  @Entity
  @Table(name = "password_resets")
  public static class PasswordReset {
    @Id
    @GeneratedValue
    public Long id;
    public String scope, email, codeHash;
    public Long restaurantId;
    public int attempts;
    public Instant expiresAt, createdAt = Instant.now();
  }

  @Entity
  @Table(name = "backups")
  public static class BackupRec {
    @Id
    @GeneratedValue
    public Long id;
    public String fileName, status = "OK", triggeredBy, sha256;
    public long sizeBytes, rowCount, durationMs;
    public int tableCount;
    @Column(length = 1000)
    public String error;
    @Column(length = 2000)
    public String details;
    public Instant createdAt = Instant.now();
  }
}
