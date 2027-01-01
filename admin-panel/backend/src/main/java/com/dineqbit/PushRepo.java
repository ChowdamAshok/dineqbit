package com.dineqbit;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface PushRepo extends JpaRepository<PushSub, Long> {
  /** Insert, or update the row this phone already has (PostgreSQL). */
  @Modifying
  @Transactional
  @Query(value = "insert into push_subs (endpoint, p256dh, auth, restaurant_id, customer_id, created_at) "
      + "values (:endpoint, :p256dh, :auth, :rid, :cid, now()) "
      + "on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, "
      + "restaurant_id = excluded.restaurant_id, customer_id = excluded.customer_id", nativeQuery = true)
  void upsert(@Param("endpoint") String endpoint, @Param("p256dh") String p256dh, @Param("auth") String auth,
      @Param("rid") Long rid, @Param("cid") Long cid);

  PushSub findByEndpoint(String endpoint);
  List<PushSub> findByRestaurantId(Long restaurantId);
}
