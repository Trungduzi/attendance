package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.entity.Teacher;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/admin/directory")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminDirectoryController {
    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private final StudentRepository students;
    private final TeacherRepository teachers;
    private final CourseClassRepository courseClasses;
    private final CourseRepository courses;
    private final EnrollmentRepository enrollments;
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final com.aface.attendance.service.UniversityService university;

    @GetMapping("/students")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> studentList(
            @RequestParam(defaultValue = "") String q,
            @RequestParam(required = false) String className,
            @RequestParam(required = false) String courseYear,
            @RequestParam(required = false) UUID courseClassId) {
        var data = students.searchDirectory(q.strip().replaceAll("\\s+", " "), className, courseYear, courseClassId);
        return ResponseEntity.ok(ApiResponse.success(data));
    }

    @GetMapping("/students/course-classes")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> studentCourseClasses() {
        return ResponseEntity.ok(ApiResponse.success(courseClasses.directoryOptions()));
    }

    @GetMapping("/students/groups")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> studentGroups() {
        return ResponseEntity.ok(ApiResponse.success(students.directoryGroups()));
    }

    @GetMapping("/teachers")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> teacherList() {
        var byTeacher = courseClasses.allTeacherAssignments(LocalDate.now(ZONE)).stream()
                .collect(Collectors.groupingBy(row -> (UUID) row.get("teacherId")));
        var data = teachers.findAll().stream()
                .map(t -> teacherProfile(t, byTeacher.getOrDefault(t.getId(), List.of()))).toList();
        return ResponseEntity.ok(ApiResponse.success(data));
    }

    private Map<String, Object> teacherProfile(Teacher teacher, List<Map<String, Object>> assignments) {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("id", teacher.getId().toString());
        data.put("code", teacher.getCode());
        data.put("name", teacher.getName());
        data.put("email", Objects.toString(teacher.getEmail(), ""));
        data.put("phone", teacher.getPhone());
        data.put("classCount", assignments.size());
        data.put("assignments", assignments);
        return data;
    }

    @GetMapping("/classes")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> classList() {
        var data = courseClasses.findAll().stream().map(c -> {
            var course = courses.findById(c.getCourseId()).orElse(null);
            var teacher = c.getTeacherId() == null ? null : teachers.findById(c.getTeacherId()).orElse(null);
            return Map.<String, Object>of("id", c.getId().toString(), "code", c.getCode(),
                    "courseCode", course == null ? "" : course.getCode(), "courseName", course == null ? "" : course.getName(),
                    "teacherName", teacher == null ? "Chưa phân công" : teacher.getName(),
                    "studentCount", enrollments.findByCourseClassId(c.getId()).size());
        }).toList();
        return ResponseEntity.ok(ApiResponse.success(data));
    }

    @GetMapping("/students/{id}")
    public ResponseEntity<ApiResponse<Map<String, Object>>> student(@PathVariable UUID id) {
        var s = students.findById(id).orElseThrow(() -> new NoSuchElementException("Không tìm thấy sinh viên"));
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("id", s.getId().toString()); data.put("mssv", s.getMssv()); data.put("name", s.getName());
        data.put("className", Optional.ofNullable(s.getClassName()).orElse("")); data.put("courseYear", Optional.ofNullable(s.getCourseYear()).orElse(""));
        data.put("email", Optional.ofNullable(s.getEmail()).orElse("")); var classes = courseClasses.studentClasses(id, LocalDate.now(ZONE));
        data.put("enrollmentCount", classes.size());
        data.put("assignments", classes);
        if (s.getUserId() != null) users.findById(s.getUserId()).ifPresent(user -> { data.put("username", user.getUsername()); data.put("enabled", user.getEnabled()); });
        return ResponseEntity.ok(ApiResponse.success(data));
    }

    @GetMapping("/teachers/{id}")
    public ResponseEntity<ApiResponse<Map<String, Object>>> teacher(@PathVariable UUID id) {
        var t = teachers.findById(id).orElseThrow(() -> new NoSuchElementException("Không tìm thấy giảng viên"));
        var data = teacherProfile(t, courseClasses.teacherAssignments(id, LocalDate.now(ZONE)));
        if (t.getUserId() != null) users.findById(t.getUserId()).ifPresent(user -> { data.put("username", user.getUsername()); data.put("enabled", user.getEnabled()); });
        return ResponseEntity.ok(ApiResponse.success(data));
    }

    @GetMapping("/classes/{id}")
    public ResponseEntity<ApiResponse<Map<String, Object>>> courseClass(@PathVariable UUID id) {
        var c = courseClasses.findById(id).orElseThrow(() -> new NoSuchElementException("Không tìm thấy lớp học phần"));
        var course = courses.findById(c.getCourseId()).orElse(null);
        var teacher = c.getTeacherId() == null ? null : teachers.findById(c.getTeacherId()).orElse(null);
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("id", c.getId().toString()); data.put("code", c.getCode()); data.put("courseCode", course == null ? "" : course.getCode());
        data.put("courseName", course == null ? "" : course.getName()); data.put("teacherCode", teacher == null ? "" : teacher.getCode()); data.put("teacherName", teacher == null ? "" : teacher.getName());
        data.put("studentCount", enrollments.findByCourseClassId(c.getId()).size());
        return ResponseEntity.ok(ApiResponse.success(data));
    }

    @PutMapping("/students/{id}")
    @Transactional
    public ResponseEntity<ApiResponse<Map<String, Object>>> updateStudent(@PathVariable UUID id, @RequestBody Map<String, String> body) {
        var s = students.findById(id).orElseThrow(() -> new NoSuchElementException("Không tìm thấy sinh viên"));
        s.setName(value(body, "name")); s.setClassName(value(body, "className")); s.setCourseYear(value(body, "courseYear")); s.setEmail(blank(value(body, "email")));
        students.save(s); return ResponseEntity.ok(ApiResponse.success(Map.of("id", s.getId().toString()), "Đã lưu thông tin sinh viên"));
    }

    @PutMapping("/teachers/{id}")
    @Transactional
    public ResponseEntity<ApiResponse<Map<String, Object>>> updateTeacher(@PathVariable UUID id, @RequestBody Map<String, String> body) {
        var t = teachers.findById(id).orElseThrow(() -> new NoSuchElementException("Không tìm thấy giảng viên"));
        t.setName(value(body, "name"));
        t.setEmail(blank(value(body, "email")));
        if (body.containsKey("phone")) t.setPhone(Teacher.normalizePhone(body.get("phone")));
        teachers.save(t);
        return ResponseEntity.ok(ApiResponse.success(Map.of("id", t.getId().toString()), "Đã lưu thông tin giảng viên"));
    }

    @PutMapping("/classes/{id}")
    @Transactional
    public ResponseEntity<ApiResponse<Map<String, Object>>> updateClass(@PathVariable UUID id, @RequestBody Map<String, String> body) {
        var c = university.requireMutableClass(id);
        String teacherCode = value(body, "teacherCode");
        var teacher = teachers.findByCode(teacherCode).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy Mã GV: " + teacherCode));
        university.changeTeacher(c, teacher.getId());
        return ResponseEntity.ok(ApiResponse.success(Map.of("id", c.getId().toString()), "Đã cập nhật giảng viên phụ trách"));
    }

    @PostMapping("/{kind}/{id}/reset-password")
    @Transactional
    public ResponseEntity<ApiResponse<Map<String, Object>>> resetPassword(@PathVariable String kind, @PathVariable UUID id) {
        var user = account(kind, id); user.setPasswordHash(passwordEncoder.encode("123456")); users.save(user);
        return ResponseEntity.ok(ApiResponse.success(Map.of("username", user.getUsername(), "defaultPassword", "123456"), "Đã đặt lại mật khẩu"));
    }

    @PatchMapping("/{kind}/{id}/account-status")
    @Transactional
    public ResponseEntity<ApiResponse<Map<String, Object>>> accountStatus(@PathVariable String kind, @PathVariable UUID id, @RequestBody Map<String, Boolean> body) {
        var user = account(kind, id); user.setEnabled(Boolean.TRUE.equals(body.get("enabled"))); users.save(user);
        return ResponseEntity.ok(ApiResponse.success(Map.of("enabled", user.getEnabled()), user.getEnabled() ? "Đã mở khóa tài khoản" : "Đã khóa tài khoản"));
    }

    private User account(String kind, UUID id) {
        UUID userId = "students".equals(kind) ? students.findById(id).orElseThrow(() -> new NoSuchElementException("Không tìm thấy sinh viên")).getUserId()
                : "teachers".equals(kind) ? teachers.findById(id).orElseThrow(() -> new NoSuchElementException("Không tìm thấy giảng viên")).getUserId() : null;
        if (userId == null) throw new IllegalArgumentException("Hồ sơ chưa có tài khoản đăng nhập");
        return users.findById(userId).orElseThrow(() -> new NoSuchElementException("Không tìm thấy tài khoản"));
    }
    private String value(Map<String, String> body, String key) { return Optional.ofNullable(body.get(key)).orElse("").trim(); }
    private String blank(String value) { return value.isBlank() ? null : value; }
}
