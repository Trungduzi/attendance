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

    public List<Map<String, Object>> getTeacherSchedules(String dateStr) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String username = auth != null ? (auth.getPrincipal() instanceof com.aface.attendance.entity.User u ? u.getUsername() : auth.getName()) : null;
        // tìm teacher theo username hoặc name
        var teacherOpt = auth != null && auth.getPrincipal() instanceof com.aface.attendance.entity.User user
                ? teacherRepo.findByUserId(user.getId())
                : Optional.<com.aface.attendance.entity.Teacher>empty();
        if (teacherOpt.isEmpty()) teacherOpt = teacherRepo.findAll().stream().filter(t -> username != null && (username.equalsIgnoreCase(t.getCode()) || username.equalsIgnoreCase(t.getName()) || (t.getEmail()!=null && username.equalsIgnoreCase(t.getEmail())))).findFirst();
        // fallback: nếu là teacher01 user, lấy teacher đầu
        if (teacherOpt.isEmpty() && username != null && username.startsWith("teacher")) {
            var all = teacherRepo.findAll();
            if (!all.isEmpty()) teacherOpt = Optional.of(all.get(0));
        }
        if (teacherOpt.isEmpty()) return List.of();
        var teacher = teacherOpt.get();
        var classes = classRepo.findAll().stream().filter(c -> teacher.getId().equals(c.getTeacherId())).collect(Collectors.toList());
        Set<UUID> classIds = classes.stream().map(CourseClass::getId).collect(Collectors.toSet());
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
        return schedules.stream().map(this::toMap).collect(Collectors.toList());
    }

    private Map<String, Object> toMap(Schedule s) {
        var cc = classRepo.findById(s.getCourseClassId()).orElse(null);
        var course = cc != null ? courseRepo.findById(cc.getCourseId()).orElse(null) : null;
        var teacher = cc != null && cc.getTeacherId() != null ? teacherRepo.findById(cc.getTeacherId()).orElse(null) : null;
        var room = s.getRoomId() != null ? roomRepo.findById(s.getRoomId()).orElse(null) : null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId().toString());
        m.put("date", s.getDate() != null ? s.getDate().toString() : null);
        m.put("startTiet", s.getStartTiet());
        m.put("endTiet", s.getEndTiet());
        m.put("courseCode", course != null ? course.getCode() : null);
        m.put("courseName", course != null ? course.getName() : null);
        m.put("classCode", cc != null ? cc.getCode() : null);
        m.put("teacherName", teacher != null ? teacher.getName() : null);
        m.put("roomName", room != null ? room.getName() : null);
        m.put("roomLat", room != null ? room.getLat() : null);
        m.put("roomLng", room != null ? room.getLng() : null);
        return m;
    }
}
