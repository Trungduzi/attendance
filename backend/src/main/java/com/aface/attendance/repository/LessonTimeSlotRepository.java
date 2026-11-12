package com.aface.attendance.repository;

import com.aface.attendance.entity.LessonTimeSlot;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LessonTimeSlotRepository extends JpaRepository<LessonTimeSlot, LessonTimeSlot.Key> {}
