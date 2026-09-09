package com.aface.attendance.repository;

import com.aface.attendance.entity.AttendanceSession;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface AttendanceSessionRepository extends JpaRepository<AttendanceSession, UUID> {
    List<AttendanceSession> findByScheduleId(UUID scheduleId);
    List<AttendanceSession> findByCourseClassId(UUID courseClassId);
    List<AttendanceSession> findByStatus(String status);
}
