package com.dineqbit;

import com.dineqbit.M.PasswordReset;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResetRepo extends JpaRepository<PasswordReset, Long> {
    List<PasswordReset> findByScopeAndEmail(String scope, String email);
}
