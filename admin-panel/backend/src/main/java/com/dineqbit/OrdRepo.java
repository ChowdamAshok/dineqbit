package com.dineqbit;

import com.dineqbit.App.Ord;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OrdRepo extends JpaRepository<Ord, Long> {
  Ord findByClientRef(String r);

  List<Ord> findByCustomerId(Long id);

  List<Ord> findByRestaurantIdOrderByIdDesc(Long rid);

  Ord findFirstByCustomerIdOrderByIdDesc(Long id);

  java.util.List<App.Ord> findTop20ByCustomerIdOrderByIdDesc(Long id);

  boolean existsByPayRef(String r);

  long countByRestaurantId(Long rid);

  List<Ord> findByRestaurantIdAndCreatedAtAfterOrderByIdDesc(Long rid, java.time.Instant since);

  List<Ord> findByClientRefIn(List<String> refs);

  List<Ord> findByRestaurantIdAndStatusIn(Long rid, List<String> st);

  List<Ord> findByRestaurantIdAndCreatedAtAfter(Long rid, java.time.Instant since,
      org.springframework.data.domain.Pageable p);

  long countByRestaurantIdAndCreatedAtAfter(Long rid, java.time.Instant since);

  long countByCustomerIdAndCouponCodeAndStatusNot(Long cid, String code, String st);

  List<Ord> findTop40ByRestaurantIdAndReadyAtNotNullOrderByIdDesc(Long rid);
}
