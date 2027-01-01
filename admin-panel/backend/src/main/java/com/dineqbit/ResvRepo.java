package com.dineqbit;

import com.dineqbit.M.Reservation;
import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResvRepo extends JpaRepository<Reservation, Long> {
    List<Reservation> findTop300ByRestaurantIdOrderBySlotDateDescSlotTimeDesc(Long rid);
}
