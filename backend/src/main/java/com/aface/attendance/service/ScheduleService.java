package com.aface.attendance.service;

import com.aface.attendance.entity.CourseClass;
import com.aface.attendance.entity.Enrollment;
import com.aface.attendance.entity.Schedule;
import com.aface.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ScheduleService {

    private final ScheduleRepository scheduleRepo;
    private final CourseClassRepository classRepo;
    private final CourseRepository courseRepo;
    private final TeacherRepository teacherRepo;
    private final RoomRepository roomRepo;
    private final EnrollmentRepository enrollmentRepo;
    private final StudentRepository studentRepo;
    private final UserRepository userRepo;
    private final TeacherAccessService access;
    private final AttendanceSessionRepository sessionRepo;
    private final AttendanceRecordRepository recordRepo;
    private final AttendancePolicyService policy;
    private final AcademicTermRepository terms;

    public List<Map<String, Object>> getTeacherSchedules(String dateStr) {
        Set<UUID> classIds = access.classIds();
        var schedules = scheduleRepo.findAll().stream().filter(s -> classIds.contains(s.getCourseClassId())).collect(Collectors.toList());
        if (dateStr != null && !dateStr.isBlank()) {
            LocalDate d = LocalDate.parse(dateStr);
            schedules = schedules.stream().filter(s -> d.equals(s.getDate())).collect(Collectors.toList());
        }
        return schedules.stream().map(this::toMap).collect(Collectors.toList());
    }

    public List<Map<String, Object>> getStudentSchedules(String dateStr) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String username = auth != null ? (auth.getPrincipal() instanceof com.aface.attendance.entity.User u ? u.getUsername() : auth.getName()) : null;
        if (username == null) return List.of();
        var studentOpt = studentRepo.findByMssv(username);
        if (studentOpt.isEmpty()) {
            // thử tìm qua user
            var userOpt = userRepo.findByUsername(username);
            if (userOpt.isPresent()) studentOpt = studentRepo.findByUserId(userOpt.get().getId());
        }
        if (studentOpt.isEmpty()) return List.of();
        var enrollments = enrollmentRepo.findByStudentId(studentOpt.get().getId());
        Set<UUID> classIds = enrollments.stream().map(Enrollment::getCourseClassId).collect(Collectors.toSet());
        var schedules = scheduleRepo.findAll().stream().filter(s -> classIds.contains(s.getCourseClassId())).collect(Collectors.toList());
        if (dateStr != null && !dateStr.isBlank()) {
            LocalDate d = LocalDate.parse(dateStr);
            schedules = schedules.stream().filter(s -> d.equals(s.getDate())).collect(Collectors.toList());
        }
        UUID studentId = studentOpt.get().getId();
        return schedules.stream().map(schedule -> {
            var result = toMap(schedule);
            var sessionId = (UUID) result.get("sessionId");
            var record = sessionId == null ? null : recordRepo.findBySessionIdAndStudentId(sessionId, studentId).orElse(null);
            result.put("attendanceStatus", record == null ? null : record.getStatus());
            result.put("manualOverride", record != null && Boolean.TRUE.equals(record.getManualOverride()));
            if (Boolean.TRUE.equals(result.get("rosterFrozen")) && record == null) result.put("attendanceAllowed", false);
            return result;
        }).collect(Collectors.toList());
    }

    private Map<String, Object> toMap(Schedule s) {
        var cc = classRepo.findById(s.getCourseClassId()).orElse(null);
        var course = cc != null ? courseRepo.findById(cc.getCourseId()).orElse(null) : null;
        var teacherName = s.isTeacherFrozen() ? s.getLessonTeacherName()
            : cc == null || cc.getTeacherId() == null ? null : teacherRepo.findHistoricalName(cc.getTeacherId()).orElse(null);
        var room = s.getRoomId() != null ? roomRepo.findById(s.getRoomId()).orElse(null) : null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId().toString());
        m.put("courseClassId", s.getCourseClassId().toString());
        m.put("date", s.getDate() != null ? s.getDate().toString() : null);
        m.put("startTiet", s.getStartTiet());
        m.put("endTiet", s.getEndTiet());
        m.put("startTime", s.getStartTime());
        m.put("endTime", s.getEndTime());
        m.put("courseCode", course != null ? course.getCode() : null);
        m.put("courseName", course != null ? course.getName() : null);
        m.put("classCode", cc != null ? cc.getCode() : null);
        var term = cc == null || cc.getTermId() == null ? null : terms.findById(cc.getTermId()).orElse(null);
        boolean locked = cc != null && (cc.isArchived() || term != null && term.isClosed());
        m.put("termLabel", term == null ? "Chưa phân kỳ" : term.getAcademicYear() + " · " + term.getName());
        m.put("teacherName", teacherName);
        m.put("roomName", room != null ? room.getName() : null);
        m.put("roomLat", room != null ? room.getLat() : null);
        m.put("roomLng", room != null ? room.getLng() : null);
        m.put("roomRadiusM", room != null ? room.getRadiusM() : null);
        var sessions = sessionRepo.findByScheduleIdOrderByStartedAtDesc(s.getId());
        var session = sessions.stream().filter(item -> "OPEN".equals(item.getStatus())).findFirst()
                .orElse(sessions.isEmpty() ? null : sessions.getFirst());
        m.put("sessionId", session == null ? null : session.getId());
        m.put("sessionStatus", session == null ? null : session.getStatus());
        m.put("rosterFrozen", session != null && session.isRosterFrozen());
        m.put("attendanceAllowed", !locked && policy.attendanceAllowed(s, session));
        m.put("canManualOpen", !locked && policy.canManualOpen(s));
        return m;
    }
}
