package com.aface.attendance.repository;

import com.aface.attendance.entity.Teacher;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface TeacherRepository extends JpaRepository<Teacher, UUID> {
    @org.springframework.data.jpa.repository.Query(value = """
            select exists(select 1 from teachers where not is_visible
                and (code = :code or lower(email) = lower(:email)))
            """, nativeQuery = true)
    boolean hasHiddenIdentity(String code, String email);

    boolean existsByCode(String code);
    boolean existsByEmailIgnoreCase(String email);
    Optional<Teacher> findByCode(String code);
    Optional<Teacher> findByName(String name);
    Optional<Teacher> findByEmail(String email);
    Optional<Teacher> findByUserId(UUID userId);
}
