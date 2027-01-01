package com.dineqbit;

import com.dineqbit.App.Customer;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CustRepo extends JpaRepository<Customer, Long> {
    Customer findByRestaurantIdAndEmail(Long rid, String e);

    Customer findByToken(String t);

    List<Customer> findTop10ByRestaurantIdOrderByCoinsDesc(Long rid);

    long countByRestaurantId(Long rid);

    List<Customer> findByRestaurantId(Long rid);
}
