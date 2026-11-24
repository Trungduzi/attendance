package com.aface.attendance.repository;

import com.aface.attendance.entity.AcademicTerm;
import org.springframework.data.jpa.repository.*;
import jakarta.persistence.LockModeType;
import java.util.*;

public interface AcademicTermRepository extends JpaRepository<AcademicTerm, UUID> {
    List<AcademicTerm> findAllByOrderByStartDateDescNameAsc();
    boolean existsByAcademicYearAndName(String academicYear, String name);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from AcademicTerm t where t.id = :id")
    Optional<AcademicTerm> findByIdForUpdate(UUID id);
}
