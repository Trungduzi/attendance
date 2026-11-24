package com.aface.attendance.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "attendance_sessions")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class AttendanceSession {
    @Id
    private UUID id;
    @Column(name = "schedule_id", nullable = false)
    private UUID scheduleId;
    @Column(name = "course_class_id", nullable = false)
    private UUID courseClassId;
    @Column(nullable = false, length = 20)
    private String status;
    @Column(name = "qr_token_hash", columnDefinition = "TEXT")
    private String qrTokenHash;
    @Column(name = "qr_expires_at")
    private Instant qrExpiresAt;
    @Column(name = "started_at")
    private Instant startedAt;
    @Column(name = "closed_at")
    private Instant closedAt;
    @Column(name = "auto_close_at")
    private Instant autoCloseAt;
    @Column(name = "reopen_count", nullable = false)
    private int reopenCount;
    private boolean rosterFrozen;
    @Column(name = "reopened_at")
    private Instant reopenedAt;
    @Column(name = "created_by")
    private UUID createdBy;
    @Column(name = "created_at")
    private Instant createdAt;
    @PrePersist
    void prePersist() {
        if (id == null) id = UUID.randomUUID();
        if (status == null) status = "OPEN";
        if (startedAt == null) startedAt = Instant.now();
        if (createdAt == null) createdAt = Instant.now();
    }
}
