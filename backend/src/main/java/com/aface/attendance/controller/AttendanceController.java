package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.service.AttendanceService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/attendance")
@RequiredArgsConstructor
public class AttendanceController {

    private final AttendanceService service;

    @PostMapping("/check")
    @PreAuthorize("hasAnyRole('STUDENT','ADMIN')")
    public ResponseEntity<ApiResponse<Map<String,Object>>> check(@RequestBody CheckRequest req) {
        return ResponseEntity.ok(ApiResponse.success(service.check(req.getScheduleId(), req.getQrToken(), req.getLat(), req.getLng(), req.getDeviceInfo(), req.getIsMockLocation(), req.getImageBase64()), "Điểm danh thành công"));
    }

    @Data
    public static class CheckRequest {
        private UUID scheduleId;
        private String qrToken;
        private Double lat;
        private Double lng;
        private String deviceInfo;
        private Boolean isMockLocation;
        private String imageBase64;
    }
}
