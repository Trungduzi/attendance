package com.aface.attendance.repository;

import com.aface.attendance.entity.CourseClass;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface CourseClassRepository extends JpaRepository<CourseClass, UUID> {
    Optional<CourseClass> findByCode(String code);
    boolean existsByCode(String code);
}
