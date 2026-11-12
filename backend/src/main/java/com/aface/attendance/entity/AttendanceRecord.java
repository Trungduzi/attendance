package com.aface.attendance.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "attendance_records")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class AttendanceRecord {
    @Id
    private UUID id;
    @Column(name = "session_id", nullable = false)
    private UUID sessionId;
    @Column(name = "student_id", nullable = false)
    private UUID studentId;
    @Column(nullable = false, length = 20)
    private String status;
    private Double lat;
    private Double lng;
    @Column(name = "distance_m")
    private Double distanceM;
    @Column(name = "face_confidence")
    private Double faceConfidence;
    @Column(name = "liveness_passed")
    private Boolean livenessPassed;
    @Column(name = "device_info", columnDefinition = "TEXT")
    private String deviceInfo;
    @Column(name = "created_at")
    private Instant createdAt;
    @Column(name = "manual_override", nullable = false)
    private Boolean manualOverride;
    @Column(name = "manual_reason", columnDefinition = "TEXT")
    private String manualReason;
    @Column(name = "manual_updated_at")
    private Instant manualUpdatedAt;
    @Column(name = "manual_updated_by")
    private UUID manualUpdatedBy;
    @Column(name = "checked_in_at")
    private Instant checkedInAt;
    @PrePersist
    void prePersist() {
        if (id == null) id = UUID.randomUUID();
        if (status == null) status = "PRESENT";
        if (createdAt == null) createdAt = Instant.now();
        if (manualOverride == null) manualOverride = false;
    }
}
