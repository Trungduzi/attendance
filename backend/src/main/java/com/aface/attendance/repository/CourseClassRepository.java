package com.aface.attendance.repository;

import com.aface.attendance.entity.CourseClass;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;

public interface CourseClassRepository extends JpaRepository<CourseClass, UUID> {
    @Query("select c from CourseClass c where c.code = :code and c.termId is null")
    Optional<CourseClass> findByCode(String code);
    Optional<CourseClass> findByCodeAndTermId(String code, UUID termId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from CourseClass c where c.id = :id")
    Optional<CourseClass> findByIdForUpdate(UUID id);
    boolean existsByCode(String code);
}
