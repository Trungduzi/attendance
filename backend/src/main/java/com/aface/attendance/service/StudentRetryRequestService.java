package com.aface.attendance.service;

import com.aface.attendance.entity.User;
import com.aface.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.*;

@Service
@RequiredArgsConstructor
public class StudentRetryRequestService {
    private final StudentRepository students;
    private final AttendanceRecordRepository records;
    private final AttendanceSessionRepository sessions;
    private final ScheduleRepository schedules;
    private final CourseClassRepository classes;
    private final CourseRepository courses;

    @Transactional(readOnly = true)
    public List<Map<String, Object>> list() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof User user)) throw new IllegalArgumentException("Vui lòng đăng nhập lại");
        var student = students.findByUserId(user.getId()).or(() -> students.findByMssv(user.getUsername()))
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy hồ sơ sinh viên"));
        List<Map<String, Object>> result = new ArrayList<>();
        for (var record : records.findByStudentIdAndStatus(student.getId(), "RETRY")) {
            var session = sessions.findById(record.getSessionId()).orElse(null);
            if (session == null) continue;
            var schedule = schedules.findById(session.getScheduleId()).orElse(null);
            var courseClass = classes.findById(session.getCourseClassId()).orElse(null);
            if (schedule == null || courseClass == null) continue;
            var course = courses.findById(courseClass.getCourseId()).orElse(null);
            boolean open = "OPEN".equals(session.getStatus()) && AttendanceDate.isToday(schedule)
                    && session.getAutoCloseAt() != null && session.getAutoCloseAt().isAfter(Instant.now());
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("sessionId", session.getId());
            item.put("scheduleId", schedule.getId());
            item.put("date", schedule.getDate());
            item.put("startTiet", schedule.getStartTiet());
            item.put("endTiet", schedule.getEndTiet());
            item.put("classCode", courseClass.getCode());
            item.put("courseName", course == null ? null : course.getName());
            item.put("reason", record.getManualReason());
            item.put("canSubmit", open);
            result.add(item);
        }
        return result;
    }
}
