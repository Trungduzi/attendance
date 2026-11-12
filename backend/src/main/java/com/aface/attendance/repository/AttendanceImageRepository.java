package com.aface.attendance.repository;

import com.aface.attendance.entity.AttendanceImage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface AttendanceImageRepository extends JpaRepository<AttendanceImage, UUID> {
    @Query("select i.recordId from AttendanceImage i where i.recordId in :ids")
    List<UUID> findExistingIds(@Param("ids") Collection<UUID> ids);
}
