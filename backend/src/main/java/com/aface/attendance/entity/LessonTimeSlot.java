package com.aface.attendance.entity;

import jakarta.persistence.*;
import lombok.*;
import java.io.Serializable;
import java.time.LocalTime;

@Entity
@Table(name = "lesson_time_slots")
@IdClass(LessonTimeSlot.Key.class)
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LessonTimeSlot {
    @Id @Column(name = "start_tiet") private Integer startTiet;
    @Id @Column(name = "end_tiet") private Integer endTiet;
    @Column(name = "start_time", nullable = false) private LocalTime startTime;
    @Column(name = "end_time", nullable = false) private LocalTime endTime;
    @Data @NoArgsConstructor @AllArgsConstructor
    public static class Key implements Serializable { private Integer startTiet; private Integer endTiet; }
}
