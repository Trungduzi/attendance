package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.service.ScheduleService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;
import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class ScheduleController {

    private final ScheduleService service;

    @GetMapping("/api/teacher/schedules")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public ResponseEntity<ApiResponse<List<Map<String,Object>>>> teacherSchedules(@RequestParam(value = "date", required = false) String date) {
        return ResponseEntity.ok(ApiResponse.success(service.getTeacherSchedules(date)));
    }

    @GetMapping("/api/student/schedules")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<ApiResponse<List<Map<String,Object>>>> studentSchedules(@RequestParam(value = "date", required = false) String date) {
        return ResponseEntity.ok(ApiResponse.success(service.getStudentSchedules(date)));
    }
}
