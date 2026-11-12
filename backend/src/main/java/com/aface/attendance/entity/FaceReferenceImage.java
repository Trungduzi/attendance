package com.aface.attendance.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "face_reference_images")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class FaceReferenceImage {
    @Id @Column(name = "student_id") private UUID studentId;
    @Column(name = "image_data", nullable = false, columnDefinition = "bytea") private byte[] imageData;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;
}
