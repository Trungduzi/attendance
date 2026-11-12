package com.aface.attendance.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity @Table(name = "attendance_adjustments")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class AttendanceAdjustment {
    @Id private UUID id;
    @Column(name = "record_id", nullable = false) private UUID recordId;
    @Column(name = "actor_id") private UUID actorId;
    @Column(name = "previous_status", nullable = false) private String previousStatus;
    @Column(name = "new_status", nullable = false) private String newStatus;
    @Column(nullable = false, columnDefinition = "TEXT") private String reason;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
}
