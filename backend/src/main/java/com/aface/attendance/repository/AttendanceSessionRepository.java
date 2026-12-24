package com.aface.attendance.repository;

import com.aface.attendance.entity.AttendanceSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.Optional;
import java.util.List;
import java.util.UUID;

public interface AttendanceSessionRepository extends JpaRepository<AttendanceSession, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from AttendanceSession s where s.id = :id")
    Optional<AttendanceSession> findByIdForUpdate(@Param("id") UUID id);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<AttendanceSession> findByScheduleIdInAndStatus(Collection<UUID> scheduleIds, String status);
    List<AttendanceSession> findByCourseClassIdInOrderByStartedAtDesc(Collection<UUID> classIds);
    List<AttendanceSession> findByScheduleIdOrderByStartedAtDesc(UUID scheduleId);
    List<AttendanceSession> findByScheduleId(UUID scheduleId);
    List<AttendanceSession> findByCourseClassId(UUID courseClassId);
    List<AttendanceSession> findByStatus(String status);
}
