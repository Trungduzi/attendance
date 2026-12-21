package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.service.StudentAttendanceHistoryService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/student/attendance-history")
@PreAuthorize("hasRole('STUDENT')")
public class StudentAttendanceHistoryController {
    private final StudentAttendanceHistoryService service;

    @GetMapping
    public ResponseEntity<ApiResponse<Map<String, Object>>> list(
            @RequestParam(required = false) UUID courseClassId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ApiResponse.success(service.list(courseClassId, status, from, to, page, size)));
    }

    @GetMapping("/{sessionId}")
    public ResponseEntity<ApiResponse<Map<String, Object>>> detail(@PathVariable UUID sessionId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ApiResponse.success(service.detail(sessionId)));
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiResponse<Void>> invalidFilter(MethodArgumentTypeMismatchException ignored) {
        return ResponseEntity.badRequest().cacheControl(CacheControl.noStore())
                .body(ApiResponse.error(400, "Bộ lọc không hợp lệ. Ngày dùng định dạng YYYY-MM-DD, trang và số dòng phải là số nguyên."));
    }
}
