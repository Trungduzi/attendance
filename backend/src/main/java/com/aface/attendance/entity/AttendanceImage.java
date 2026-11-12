package com.aface.attendance.entity;

import jakarta.persistence.*;
import lombok.*;
import java.util.UUID;

@Entity
@Table(name = "attendance_images")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class AttendanceImage {
    @Id @Column(name = "record_id") private UUID recordId;
    @Column(name = "image_data", nullable = false, columnDefinition = "bytea") private byte[] imageData;
}
