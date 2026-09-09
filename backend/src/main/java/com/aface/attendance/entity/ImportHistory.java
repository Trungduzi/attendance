package com.aface.attendance.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "import_histories")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class ImportHistory {
    @Id
    private UUID id;
    private String type;
    private String filename;
    @Column(name = "total_rows")
    private Integer totalRows;
    @Column(name = "created_count")
    private Integer createdCount;
    @Column(name = "updated_count")
    private Integer updatedCount;
    @Column(name = "error_count")
    private Integer errorCount;
    private String status;
    @Column(name = "created_by")
    private UUID createdBy;
    @Column(name = "created_at")
    private Instant createdAt;
    @Column(name = "rolled_back_at")
    private Instant rolledBackAt;
    @PrePersist
    void prePersist() {
        if (id == null) id = UUID.randomUUID();
        if (createdAt == null) createdAt = Instant.now();
        if (status == null) status = "COMPLETED";
    }
}
