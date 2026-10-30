package com.aface.attendance.repository;

import com.aface.attendance.entity.Schedule;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
import java.util.List;
import java.time.LocalDate;

public interface ScheduleRepository extends JpaRepository<Schedule, UUID> {
    List<Schedule> findByCourseClassId(UUID courseClassId);
    boolean existsByCourseClassIdAndRoomIdAndDateAndStartTietAndEndTiet(UUID courseClassId, UUID roomId, LocalDate date, Integer startTiet, Integer endTiet);
}
