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

    List<CourseClass> findByCodeAndArchivedFalse(String code);

    String ASSIGNMENT_FIELDS_FROM = """
            cast(cc.id as text) AS id, cc.code, c.name AS "courseName",
                   t.name AS term, t.academic_year AS "academicYear",
                   CASE WHEN cc.archived OR coalesce(t.closed, false) OR t.end_date < :today
                             OR max(s.date) < :today THEN 'COMPLETED'
                        WHEN min(s.date) > :today THEN 'UPCOMING'
                        WHEN count(s.date) = 0 THEN 'NO_SCHEDULE'
                        ELSE 'ACTIVE' END AS state
            FROM course_classes cc JOIN courses c ON c.id = cc.course_id
            LEFT JOIN academic_terms t ON t.id = cc.term_id
            LEFT JOIN schedules s ON s.course_class_id = cc.id
            """;

    String ASSIGNMENT_GROUP_ORDER = """
            GROUP BY cc.id, c.name, t.id
            ORDER BY t.start_date DESC NULLS LAST, c.name, cc.code
            """;

    String TEACHER_ASSIGNMENTS = """
            SELECT cc.teacher_id AS "teacherId",
            """ + ASSIGNMENT_FIELDS_FROM + """
            WHERE cc.teacher_id IS NOT NULL AND NOT cc.import_rolled_back
            GROUP BY cc.id, c.name, t.id
            UNION ALL
            SELECT DISTINCT s.lesson_teacher_id, cast(cc.id as text), cc.code,
                   c.name, t.name, t.academic_year, 'COMPLETED'
            FROM course_classes cc JOIN courses c ON c.id = cc.course_id
            LEFT JOIN academic_terms t ON t.id = cc.term_id
            JOIN schedules s ON s.course_class_id = cc.id
            WHERE s.lesson_teacher_id IS NOT NULL AND cc.teacher_id IS DISTINCT FROM s.lesson_teacher_id
              AND NOT cc.import_rolled_back
            """;

    @Query(value = """
            SELECT id, code, "courseName", term, "academicYear", state FROM (
            """ + TEACHER_ASSIGNMENTS + """
            ) assignments WHERE "teacherId" = :teacherId
            ORDER BY "academicYear" DESC NULLS LAST, "courseName", code
            """, nativeQuery = true)
    List<Map<String, Object>> teacherAssignments(UUID teacherId, java.time.LocalDate today);

    @Query(value = TEACHER_ASSIGNMENTS + """
            ORDER BY "academicYear" DESC NULLS LAST, "courseName", code
            """, nativeQuery = true)
    List<Map<String, Object>> allTeacherAssignments(java.time.LocalDate today);

    @Query(value = "SELECT " + ASSIGNMENT_FIELDS_FROM + """
            JOIN enrollments e ON e.course_class_id = cc.id
            WHERE e.student_id = :studentId AND e.status = 'ACTIVE' AND NOT cc.import_rolled_back
            """ + ASSIGNMENT_GROUP_ORDER, nativeQuery = true)
    List<Map<String, Object>> studentClasses(UUID studentId, java.time.LocalDate today);

    boolean existsByCode(String code);

    @Query(value = """
            SELECT cast(cc.id as text) AS id, cc.code, c.code AS "courseCode", c.name AS "courseName",
                   cast(cc.term_id as text) AS "termId", cc.archived, t.name AS term, t.academic_year AS "academicYear"
            FROM course_classes cc JOIN courses c ON c.id = cc.course_id
            LEFT JOIN academic_terms t ON t.id = cc.term_id
            WHERE NOT cc.import_rolled_back
            ORDER BY t.academic_year DESC NULLS LAST, t.name DESC, c.name, cc.code
            """, nativeQuery = true)
    List<Map<String, Object>> directoryOptions();
}
