package com.dineqbit;

import com.dineqbit.M.TicketMsg;
import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TicketMsgRepo extends JpaRepository<TicketMsg, Long> {
    List<TicketMsg> findByTicketIdOrderByIdAsc(Long id);

    long countByTicketId(Long id);
}
