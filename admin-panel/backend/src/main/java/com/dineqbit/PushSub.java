package com.dineqbit;

import jakarta.persistence.*;
import java.time.Instant;

/** One phone or browser that allowed notifications. */
@Entity
@Table(name = "push_subs")
public class PushSub {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
  @Column(unique = true, length = 600) public String endpoint;
  public String p256dh, auth, reminded;
  public Long restaurantId, customerId;
  public Instant createdAt = Instant.now();
}
