package com.aface.attendance.repository;

import com.aface.attendance.entity.ImportHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface ImportHistoryRepository extends JpaRepository<ImportHistory, UUID> {
    List<ImportHistory> findByTypeOrderByCreatedAtDesc(String type);
    List<ImportHistory> findAllByOrderByCreatedAtDesc();
}
