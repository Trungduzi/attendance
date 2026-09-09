package com.aface.attendance.repository;

import com.aface.attendance.entity.Student;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface StudentRepository extends JpaRepository<Student, UUID> {
    Optional<Student> findByMssv(String mssv);
    boolean existsByMssv(String mssv);
    Optional<Student> findByUserId(UUID userId);
}
