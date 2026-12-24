package com.aface.attendance.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

@Entity
@Table(name = "schedules")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Schedule {
    @Id
    private UUID id;
    @Column(name = "course_class_id", nullable = false)
    private UUID courseClassId;
    private boolean teacherFrozen;
    private UUID lessonTeacherId;
    private String lessonTeacherName;
    @Column(name = "room_id")
    private UUID roomId;
    private LocalDate date;
    @Column(name = "start_tiet")
    private Integer startTiet;
    @Column(name = "end_tiet")
    private Integer endTiet;
    @Column(name = "start_time")
    private LocalTime startTime;
    @Column(name = "end_time")
    private LocalTime endTime;
    @Column(name = "created_at")
    private Instant createdAt;
    @PrePersist
    void prePersist() { if (id==null) id=UUID.randomUUID(); createdAt=Instant.now(); }
}
