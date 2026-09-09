package com.aface.attendance.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "face_profiles")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class FaceProfile {
    @Id
    @Column(name = "student_id")
    private UUID studentId;
    @Column(columnDefinition = "TEXT")
    private String embedding; // JSON array 512 floats, TEXT để tránh pgvector
    @Column(name = "is_verified")
    private Boolean isVerified;
    @Column(name = "created_at")
    private Instant createdAt;
    @Column(name = "updated_at")
    private Instant updatedAt;
    @PrePersist
    void prePersist() {
        createdAt = Instant.now();
        updatedAt = Instant.now();
        if (isVerified == null) isVerified = false;
    }
    @PreUpdate
    void preUpdate() { updatedAt = Instant.now(); }
}
