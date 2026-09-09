package com.aface.attendance.repository;

import com.aface.attendance.entity.Enrollment;
import com.aface.attendance.entity.EnrollmentId;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface EnrollmentRepository extends JpaRepository<Enrollment, EnrollmentId> {
    List<Enrollment> findByStudentId(UUID studentId);
    List<Enrollment> findByCourseClassId(UUID courseClassId);
    boolean existsByStudentIdAndCourseClassId(UUID studentId, UUID courseClassId);
}
