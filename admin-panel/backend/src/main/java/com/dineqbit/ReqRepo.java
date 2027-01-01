package com.dineqbit;

import com.dineqbit.App.Req;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReqRepo extends JpaRepository<Req, Long> {
    List<Req> findByRestaurantIdAndDoneFalseOrderByIdAsc(Long rid);

    List<Req> findByRestaurantIdAndTableNoAndDoneFalse(Long rid, int t);

    Req findFirstByRestaurantIdAndTableNoAndTypeAndDoneFalse(Long rid, int t, String ty);
}
