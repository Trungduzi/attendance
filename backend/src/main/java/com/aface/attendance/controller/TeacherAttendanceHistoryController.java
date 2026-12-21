package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.service.TeacherAttendanceHistoryService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/teacher/attendance-history")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
public class TeacherAttendanceHistoryController {
    private final TeacherAttendanceHistoryService service;

    @GetMapping
    public ApiResponse<Map<String, Object>> list(
            @RequestParam(required = false) UUID courseClassId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.success(service.list(courseClassId, status, from, to, page, size));
    }

    @GetMapping("/{sessionId}/events")
    public ApiResponse<Map<String, Object>> events(@PathVariable UUID sessionId) {
        return ApiResponse.success(service.events(sessionId));
    }
}
