package com.dineqbit;

import com.dineqbit.M.Ticket;
import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TicketRepo extends JpaRepository<Ticket, Long> {
    List<Ticket> findByRestaurantIdOrderByUpdatedAtDesc(Long rid);

    List<Ticket> findTop300ByOrderByUpdatedAtDesc();

    long countByStatusIn(List<String> st);
}
