package com.aface.attendance.repository;

import com.aface.attendance.entity.Enrollment;
import com.aface.attendance.entity.EnrollmentId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;
import java.util.UUID;

public interface EnrollmentRepository extends JpaRepository<Enrollment, EnrollmentId> {
    List<Enrollment> findByCourseClassIdAndStatus(UUID courseClassId, String status);
    @Query("select e from Enrollment e where e.studentId = :studentId and e.status = 'ACTIVE'")
    List<Enrollment> findByStudentId(UUID studentId);
    @Query("select e from Enrollment e where e.courseClassId = :courseClassId and e.status = 'ACTIVE'")
    List<Enrollment> findByCourseClassId(UUID courseClassId);
    @Query("select count(e) > 0 from Enrollment e where e.studentId = :studentId and e.courseClassId = :courseClassId and e.status = 'ACTIVE'")
    boolean existsByStudentIdAndCourseClassId(UUID studentId, UUID courseClassId);
}
