package com.dineqbit;

import com.dineqbit.App.MenuItem;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MenuRepo extends JpaRepository<MenuItem, Long> {
    List<MenuItem> findByRestaurantId(Long rid);

    long countByRestaurantId(Long rid);
}
