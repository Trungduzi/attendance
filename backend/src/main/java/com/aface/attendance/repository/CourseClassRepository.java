package com.aface.attendance.repository;

import com.aface.attendance.entity.CourseClass;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

public interface CourseClassRepository extends JpaRepository<CourseClass, UUID> {
    @Query("select c from CourseClass c where c.code = :code and c.termId is null")
    Optional<CourseClass> findByCode(String code);
    Optional<CourseClass> findByCodeAndTermId(String code, UUID termId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from CourseClass c where c.id = :id")
    Optional<CourseClass> findByIdForUpdate(UUID id);
    @org.springframework.data.jpa.repository.Modifying(flushAutomatically = true)
    @Query(value = """
            UPDATE course_classes c SET import_rolled_back = true
            WHERE c.id = :id AND NOT EXISTS (SELECT 1 FROM schedules s WHERE s.course_class_id = c.id)
              AND NOT EXISTS (SELECT 1 FROM enrollments e WHERE e.course_class_id = c.id)
              AND NOT EXISTS (SELECT 1 FROM attendance_sessions a WHERE a.course_class_id = c.id)
              AND NOT EXISTS (SELECT 1 FROM academic_audit a WHERE a.class_id = c.id)
            """, nativeQuery = true)
    int hideUnusedImportedClass(UUID id);

    boolean existsByCode(String code);

    @Query(value = """
            SELECT cast(cc.id as text) AS id, cc.code, c.code AS "courseCode", c.name AS "courseName",
                   t.name AS term, t.academic_year AS "academicYear"
            FROM course_classes cc JOIN courses c ON c.id = cc.course_id
            LEFT JOIN academic_terms t ON t.id = cc.term_id
            WHERE NOT cc.import_rolled_back
            ORDER BY t.academic_year DESC NULLS LAST, t.name DESC, c.name, cc.code
            """, nativeQuery = true)
    List<Map<String, Object>> directoryOptions();
}
