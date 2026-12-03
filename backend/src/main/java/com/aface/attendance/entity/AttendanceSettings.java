package com.aface.attendance.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "attendance_settings")
@Getter @Setter @NoArgsConstructor
public class AttendanceSettings {
    @Id private Integer id;
    @Column(name = "manual_open_enabled", nullable = false) private boolean manualOpenEnabled;
    @Column(name = "minutes_before_start", nullable = false) private int minutesBeforeStart;
    @Column(name = "minutes_after_start", nullable = false) private int minutesAfterStart;
    @Column(name = "reopen_enabled", nullable = false) private boolean reopenEnabled;
    @Column(name = "reopen_within_days", nullable = false) private int reopenWithinDays;
    @Column(name = "reopen_duration_minutes", nullable = false) private int reopenDurationMinutes;
    @Column(name = "teacher_roster_management_enabled", nullable = false) private boolean teacherRosterManagementEnabled;
    @Column(name = "max_reopens", nullable = false) private int maxReopens;
}
