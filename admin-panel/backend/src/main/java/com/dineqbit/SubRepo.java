package com.dineqbit;

import com.dineqbit.M.Subscription;
import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SubRepo extends JpaRepository<Subscription, Long> {
    Subscription findByRestaurantId(Long rid);
}
