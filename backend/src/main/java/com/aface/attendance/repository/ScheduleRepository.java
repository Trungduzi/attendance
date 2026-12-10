package com.aface.attendance.repository;

import com.aface.attendance.entity.Schedule;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import java.util.List;
import java.time.LocalDate;

public interface ScheduleRepository extends JpaRepository<Schedule, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Schedule s where s.id = :id")
    Optional<Schedule> findByIdForUpdate(@Param("id") UUID id);
    List<Schedule> findByCourseClassId(UUID courseClassId);
    List<Schedule> findByDate(LocalDate date);
    boolean existsByCourseClassIdAndRoomIdAndDateAndStartTietAndEndTiet(UUID courseClassId, UUID roomId, LocalDate date, Integer startTiet, Integer endTiet);
    boolean existsByRoomId(UUID roomId);
}
