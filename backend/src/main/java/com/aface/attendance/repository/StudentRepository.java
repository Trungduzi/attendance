package com.aface.attendance.repository;

import com.aface.attendance.entity.Student;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

public interface StudentRepository extends JpaRepository<Student, UUID> {
    Optional<Student> findByMssv(String mssv);
    List<Student> findByMssvIn(Collection<String> mssvs);
    boolean existsByMssv(String mssv);
    Optional<Student> findByUserId(UUID userId);

    @Query(value = """
            SELECT cast(s.id as text) AS id, s.mssv, s.name,
                   coalesce(s.class_name, '') AS "className", coalesce(s.course_year, '') AS "courseYear",
                   coalesce(s.email, '') AS email,
                   (SELECT count(*) FROM enrollments e WHERE e.student_id = s.id) AS "enrollmentCount"
            FROM students s
            WHERE (cast(:className as text) IS NULL OR coalesce(s.class_name, '') = :className)
              AND (cast(:courseYear as text) IS NULL OR coalesce(s.course_year, '') = :courseYear)
              AND (cast(:courseClassId as uuid) IS NULL OR EXISTS (
                  SELECT 1 FROM enrollments e
                  WHERE e.student_id = s.id AND e.course_class_id = :courseClassId AND e.status = 'ACTIVE'
              ))
              AND NOT EXISTS (
                SELECT 1 FROM unnest(string_to_array(lower(unaccent(:q)), ' ')) AS words(term)
                WHERE strpos(lower(unaccent(concat_ws(' ', s.name, s.mssv, s.email, s.class_name, s.course_year))), term) = 0
            )
            ORDER BY s.name, s.mssv
            """, nativeQuery = true)
    List<Map<String, Object>> searchDirectory(@Param("q") String query,
            @Param("className") String className, @Param("courseYear") String courseYear,
            @Param("courseClassId") UUID courseClassId);

    @Query(value = """
            SELECT DISTINCT coalesce(course_year, '') AS "courseYear", coalesce(class_name, '') AS "className"
            FROM students
            ORDER BY "courseYear" DESC, "className"
            """, nativeQuery = true)
    List<Map<String, Object>> directoryGroups();
}
