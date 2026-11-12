package com.aface.attendance.service;

import com.aface.attendance.entity.Schedule;
import java.time.LocalDate;
import java.time.ZoneId;

final class AttendanceDate {
    private static final ZoneId SCHOOL_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private AttendanceDate() {}
    static boolean isToday(Schedule schedule) { return LocalDate.now(SCHOOL_ZONE).equals(schedule.getDate()); }
    static void requireToday(Schedule schedule) {
        if (!isToday(schedule)) throw new IllegalArgumentException("Chỉ có thể điểm danh vào ngày diễn ra buổi học (giờ Việt Nam)");
    }
}
