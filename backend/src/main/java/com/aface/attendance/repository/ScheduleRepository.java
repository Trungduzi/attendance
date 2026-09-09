package com.aface.attendance.repository;

import com.aface.attendance.entity.Schedule;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
import java.util.List;

public interface ScheduleRepository extends JpaRepository<Schedule, UUID> {
    List<Schedule> findByCourseClassId(UUID courseClassId);
}
