package com.dineqbit;

import com.dineqbit.M.AuditLog;
import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuditRepo extends JpaRepository<AuditLog, Long> {
    List<AuditLog> findTop300ByOrderByIdDesc();

    long countByActionAndTsAfter(String a, Instant t);

    void deleteByTsBefore(Instant t);
}
