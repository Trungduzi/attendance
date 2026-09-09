package com.aface.attendance.repository;

import com.aface.attendance.entity.ImportHistoryDetail;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface ImportHistoryDetailRepository extends JpaRepository<ImportHistoryDetail, UUID> {
    List<ImportHistoryDetail> findByHistoryIdOrderByRowNum(UUID historyId);
}
