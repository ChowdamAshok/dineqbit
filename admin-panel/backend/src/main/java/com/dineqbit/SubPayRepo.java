package com.dineqbit;

import com.dineqbit.M.SubPayment;
import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SubPayRepo extends JpaRepository<SubPayment, Long> {
    List<SubPayment> findTop200ByOrderByIdDesc();

    List<SubPayment> findByRestaurantIdOrderByIdDesc(Long rid);
}
