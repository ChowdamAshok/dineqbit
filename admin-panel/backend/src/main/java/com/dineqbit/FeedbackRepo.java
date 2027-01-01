package com.dineqbit;

import com.dineqbit.App.Feedback;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FeedbackRepo extends JpaRepository<Feedback, Long> {
  boolean existsByOrderIdAndMenuItemId(Long orderId, Long menuItemId);

  List<Feedback> findByOrderIdIn(List<Long> ids);

  List<Feedback> findTop20ByRestaurantIdAndMenuItemIdAndHiddenFalseOrderByIdDesc(Long rid, Long mid);

  List<Feedback> findTop200ByRestaurantIdAndHiddenFalseAndMessageNotNullOrderByIdDesc(Long rid);

  List<Feedback> findTop300ByRestaurantIdOrderByIdDesc(Long rid);

  @Query("select f.menuItemId, avg(f.rating), count(f) from Feedback f where f.restaurantId = :rid and f.hidden = false and f.source = 'CUSTOMER' and f.menuItemId is not null group by f.menuItemId")
  List<Object[]> summary(@Param("rid") Long rid);
}
