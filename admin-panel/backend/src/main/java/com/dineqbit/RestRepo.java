package com.dineqbit;

import com.dineqbit.App.Restaurant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RestRepo extends JpaRepository<Restaurant, Long> {
    Restaurant findByCode(String c);

    Restaurant findByKitchenCode(String c);

    boolean existsByCode(String c);

    boolean existsByKitchenCode(String c);
}
