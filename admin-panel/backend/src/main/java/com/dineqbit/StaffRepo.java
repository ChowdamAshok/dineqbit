package com.dineqbit;

import com.dineqbit.App.StaffUser;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StaffRepo extends JpaRepository<StaffUser, Long> {
    StaffUser findByEmail(String e);

    List<StaffUser> findByRestaurantId(Long rid);

    long countByRestaurantId(Long rid);
}
