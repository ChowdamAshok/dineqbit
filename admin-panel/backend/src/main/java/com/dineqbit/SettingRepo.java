package com.dineqbit;

import com.dineqbit.M.Setting;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SettingRepo extends JpaRepository<Setting, String> {
}
