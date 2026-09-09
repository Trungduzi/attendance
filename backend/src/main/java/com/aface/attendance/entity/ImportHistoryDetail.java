package com.aface.attendance.entity;

import jakarta.persistence.*;
import lombok.*;
import java.util.UUID;

@Entity
@Table(name = "import_history_details")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class ImportHistoryDetail {
    @Id
    private UUID id;
    @Column(name = "history_id")
    private UUID historyId;
    @Column(name = "row_num")
    private Integer rowNum;
    @Column(columnDefinition = "TEXT")
    private String data;
    @Column(name = "old_data", columnDefinition = "TEXT")
    private String oldData;
    private String status;
    @Column(name = "error_message")
    private String errorMessage;
    @Column(name = "created_ids", columnDefinition = "TEXT")
    private String createdIds;
    @PrePersist
    void prePersist() { if (id == null) id = UUID.randomUUID(); }
}
