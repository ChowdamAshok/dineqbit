package com.dineqbit;

import com.dineqbit.App.Promo;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PromoRepo extends JpaRepository<Promo, Long> {
    List<Promo> findByRestaurantIdOrderByIdDesc(Long rid);
}
