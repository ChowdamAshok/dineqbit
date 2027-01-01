package com.dineqbit;

import com.dineqbit.M.Refund;
import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RefundRepo extends JpaRepository<Refund, Long> {
    List<Refund> findTop300ByRestaurantIdOrderByIdDesc(Long rid);

    List<Refund> findByOrderId(Long oid);

    List<Refund> findByOrderIdIn(List<Long> ids);
}
