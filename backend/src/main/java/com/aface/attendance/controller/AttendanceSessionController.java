package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.service.AttendanceSessionService;
import com.aface.attendance.service.AttendanceAdjustmentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AttendanceSessionController {

    private final AttendanceSessionService service;
    private final AttendanceAdjustmentService adjustments;

    public record AdjustmentRequest(String status, String reason) {}

    @PutMapping("/teacher/sessions/{sessionId}/students/{studentId}/attendance")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public ResponseEntity<ApiResponse<Void>> adjust(@PathVariable UUID sessionId, @PathVariable UUID studentId, @RequestBody AdjustmentRequest request) {
        adjustments.adjust(sessionId, studentId, request.status(), request.reason());
        return ResponseEntity.ok(ApiResponse.success(null, "Đã cập nhật trạng thái điểm danh"));
    }

    @GetMapping("/teacher/sessions")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public ResponseEntity<ApiResponse<List<Map<String,Object>>>> list() {
        return ResponseEntity.ok(ApiResponse.success(service.list()));
    }

    @PostMapping("/teacher/sessions")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public ResponseEntity<ApiResponse<Map<String,Object>>> create(@RequestBody Map<String,String> body) {
        String scheduleId = body.get("scheduleId");
        if (scheduleId == null) throw new IllegalArgumentException("Thiếu scheduleId");
        return ResponseEntity.ok(ApiResponse.success(service.create(UUID.fromString(scheduleId)), "Tạo phiên điểm danh thành công"));
    }

    @PostMapping("/teacher/sessions/{id}/refresh-qr")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public ResponseEntity<ApiResponse<Map<String,Object>>> refreshQr(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(service.refreshQr(id)));
    }

    @PostMapping("/teacher/sessions/{id}/close")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public ResponseEntity<ApiResponse<Map<String,Object>>> close(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(service.close(id), "Đã đóng phiên điểm danh"));
    }

    @PostMapping("/teacher/sessions/{id}/reopen")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public ResponseEntity<ApiResponse<Map<String,Object>>> reopen(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(service.reopen(id), "Đã mở lại điểm danh theo cấu hình"));
    }

    @GetMapping("/teacher/sessions/{id}")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public ResponseEntity<ApiResponse<Map<String,Object>>> get(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(service.getSession(id)));
    }

    @GetMapping("/teacher/schedules/{scheduleId}/sessions")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public ResponseEntity<ApiResponse<List<Map<String,Object>>>> listBySchedule(@PathVariable UUID scheduleId) {
        return ResponseEntity.ok(ApiResponse.success(service.listBySchedule(scheduleId)));
    }
}
