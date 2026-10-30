package com.aface.attendance.controller;

import com.aface.attendance.config.RateLimitConfig;
import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.service.ReportService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class ReportController {

    private final ReportService reportService;
    private final RateLimitConfig rateLimit;

    // Teacher: records for session
    @GetMapping("/api/teacher/sessions/{id}/records")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public ResponseEntity<ApiResponse<List<Map<String,Object>>>> teacherRecords(@PathVariable UUID id) {
        var list = reportService.getRecords(id);
        return ResponseEntity.ok(ApiResponse.success(list, "OK"));
    }

    // Admin + Teacher export Excel
    @GetMapping("/api/admin/reports/export")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<byte[]> adminExport(@RequestParam UUID sessionId, @RequestParam(defaultValue = "excel") String format, HttpServletRequest req) {
        return doExport(sessionId, req);
    }

    @GetMapping("/api/teacher/reports/export")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public ResponseEntity<byte[]> teacherExport(@RequestParam UUID sessionId, @RequestParam(defaultValue = "excel") String format, HttpServletRequest req) {
        return doExport(sessionId, req);
    }

    private ResponseEntity<byte[]> doExport(UUID sessionId, HttpServletRequest req) {
        String key = req.getRemoteAddr() + ":" + sessionId;
        if (!rateLimit.tryConsume(key)) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .header("Retry-After", "60")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body("{\"code\":429,\"message\":\"Quá nhiều yêu cầu, thử lại sau 60s\"}".getBytes());
        }
        byte[] excel = reportService.exportExcel(sessionId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=attendance-" + sessionId + ".xlsx")
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .contentLength(excel.length)
                .body(excel);
    }
}
