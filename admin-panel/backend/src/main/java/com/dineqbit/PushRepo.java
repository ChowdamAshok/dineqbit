package com.dineqbit;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PushRepo extends JpaRepository<PushSub, Long> {
  PushSub findByEndpoint(String endpoint);
  List<PushSub> findByRestaurantId(Long restaurantId);
}
