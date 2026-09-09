package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/admin/stats")
@RequiredArgsConstructor
public class AdminStatsController {

    private final TeacherRepository teacherRepo;
    private final StudentRepository studentRepo;
    private final CourseRepository courseRepo;
    private final CourseClassRepository classRepo;
    private final ScheduleRepository scheduleRepo;
    private final ImportHistoryRepository historyRepo;

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> stats() {
        long teachers = teacherRepo.count();
        long students = studentRepo.count();
        long courses = courseRepo.count();
        long classes = classRepo.count();
        long schedules = scheduleRepo.count();
        long imports = historyRepo.count();
        return ResponseEntity.ok(ApiResponse.success(Map.of(
                "teachers", teachers,
                "students", students,
                "courses", courses,
                "classes", classes,
                "schedules", schedules,
                "imports", imports
        ), "Lấy thống kê thành công"));
    }
}
