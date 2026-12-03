package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.service.AttendanceService;
import com.aface.attendance.service.FaceScanTicketService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/attendance")
@RequiredArgsConstructor
public class AttendanceController {

    private final AttendanceService service;
    private final FaceScanTicketService scanTickets;

    @PostMapping("/validate-qr")
    @PreAuthorize("hasAnyRole('STUDENT','ADMIN')")
    public ResponseEntity<ApiResponse<Map<String,Object>>> validateQr(@RequestBody CheckRequest req) {
        return ResponseEntity.ok(ApiResponse.success(service.validateQr(req.getScheduleId(), req.getQrToken())));
    }

    @PostMapping("/scan/start")
    @PreAuthorize("hasAnyRole('STUDENT','ADMIN')")
    public ResponseEntity<ApiResponse<Map<String,Object>>> startScan(@RequestBody CheckRequest req) {
        var result = service.validateQr(req.getScheduleId(), req.getQrToken());
        return ResponseEntity.ok(ApiResponse.success(scanTickets.issue(req.getScheduleId(), (UUID) result.get("sessionId"))));
    }

    @PostMapping("/check")
    @PreAuthorize("hasAnyRole('STUDENT','ADMIN')")
    public ResponseEntity<ApiResponse<Map<String,Object>>> check(@RequestBody CheckRequest req) {
        throw new IllegalArgumentException("Vui lòng tải lại trang để sử dụng xác thực video mới.");
    }

    @PostMapping(value="/check-video",consumes="multipart/form-data")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<?> checkVideo(@RequestParam UUID scheduleId,@RequestParam UUID scanTicket,
        @RequestParam Double lat,@RequestParam Double lng,@RequestParam(required=false) String deviceInfo,
        @RequestParam(defaultValue="false") Boolean isMockLocation,@RequestPart org.springframework.web.multipart.MultipartFile video) {
        UUID sessionId=scanTickets.consume(scanTicket,scheduleId);
        return ResponseEntity.ok(ApiResponse.success(service.checkVideo(scheduleId,sessionId,lat,lng,deviceInfo,isMockLocation,video)));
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
        private UUID scanTicket;
        private List<String> frames;
    }
}
