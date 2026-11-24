package com.aface.attendance.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "enrollments")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
@IdClass(EnrollmentId.class)
public class Enrollment {
    @Id
    @Column(name = "student_id")
    private UUID studentId;
    @Id
    @Column(name = "course_class_id")
    private UUID courseClassId;
    @Column(name = "created_at")
    private Instant createdAt;
    @Builder.Default private String status = "ACTIVE";
    @Builder.Default private String studyType = "REGULAR";
    private Instant withdrawnAt;
    private String withdrawalReason;
    @PrePersist
    void prePersist() { if (createdAt == null) createdAt = Instant.now(); }
}
