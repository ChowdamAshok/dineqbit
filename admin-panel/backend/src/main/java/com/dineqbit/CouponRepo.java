package com.dineqbit;

import com.dineqbit.M.Coupon;
import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CouponRepo extends JpaRepository<Coupon, Long> {
    List<Coupon> findByRestaurantIdOrderByIdDesc(Long rid);

    Coupon findByRestaurantIdAndCodeIgnoreCase(Long rid, String code);
}
