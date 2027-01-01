package com.dineqbit;

import com.dineqbit.M.BackupRec;
import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BackupRepo extends JpaRepository<BackupRec, Long> {
    List<BackupRec> findTop60ByOrderByIdDesc();
}
