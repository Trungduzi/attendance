package com.aface.attendance.repository;

import com.aface.attendance.entity.Teacher;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface TeacherRepository extends JpaRepository<Teacher, UUID> {
    Optional<Teacher> findByCode(String code);
    Optional<Teacher> findByName(String name);
    Optional<Teacher> findByEmail(String email);
    Optional<Teacher> findByUserId(UUID userId);
}
