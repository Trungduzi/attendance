package com.aface.attendance.repository;
import com.aface.attendance.entity.AttendanceSettings;
import org.springframework.data.jpa.repository.JpaRepository;
public interface AttendanceSettingsRepository extends JpaRepository<AttendanceSettings, Integer> {}
