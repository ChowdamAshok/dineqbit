package com.dineqbit;

import com.dineqbit.M.InventoryItem;
import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvRepo extends JpaRepository<InventoryItem, Long> {
    List<InventoryItem> findTop500ByRestaurantIdOrderByNameAsc(Long rid);
}
