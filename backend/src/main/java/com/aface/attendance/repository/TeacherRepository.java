package com.aface.attendance.repository;

import com.aface.attendance.entity.Teacher;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface TeacherRepository extends JpaRepository<Teacher, UUID> {
    // Former staff may already be hidden from the active directory.
    @org.springframework.data.jpa.repository.Query(value = "select name from teachers where id = :id", nativeQuery = true)
    Optional<String> findHistoricalName(UUID id);

    @org.springframework.data.jpa.repository.Query(value = """
            select exists(select 1 from teachers where not is_visible
                and (code = :code or lower(email) = lower(:email)))
            """, nativeQuery = true)
    boolean hasHiddenIdentity(String code, String email);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select t from Teacher t where t.id = :id")
    Optional<Teacher> findByIdForUpdate(UUID id);

    boolean existsByCode(String code);
    boolean existsByEmailIgnoreCase(String email);
    Optional<Teacher> findByCode(String code);
    Optional<Teacher> findByName(String name);
    Optional<Teacher> findByEmail(String email);
    Optional<Teacher> findByUserId(UUID userId);
}
