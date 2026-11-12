package com.aface.attendance.repository;
import com.aface.attendance.entity.AttendanceAdjustment;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
public interface AttendanceAdjustmentRepository extends JpaRepository<AttendanceAdjustment, UUID> {}
