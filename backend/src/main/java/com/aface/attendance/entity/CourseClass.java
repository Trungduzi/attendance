package com.aface.attendance.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@org.hibernate.annotations.SQLRestriction("not import_rolled_back")
@Table(name = "course_classes")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class CourseClass {
    @Id
    private UUID id;
    @Column(name = "course_id", nullable = false)
    private UUID courseId;
    @Column(nullable = false, length = 50)
    private String code;
    private UUID termId;
    private Integer capacity;
    @Builder.Default private int warningPercent = 20;
    private boolean archived;
    @Column(name = "teacher_id")
    private UUID teacherId;
    @Column(name = "created_at")
    private Instant createdAt;
    @PrePersist
    void prePersist() { if (id==null) id=UUID.randomUUID(); createdAt=Instant.now(); }
}
