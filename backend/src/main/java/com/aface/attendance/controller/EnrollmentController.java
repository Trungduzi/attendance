package com.aface.attendance.controller;

import com.aface.attendance.dto.request.EnrollmentSyncRequest;
import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.service.EnrollmentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/enrollments")
@RequiredArgsConstructor
public class EnrollmentController {

    private final EnrollmentService service;

    @PostMapping("/sync")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Map<String,Object>>> sync(@RequestBody EnrollmentSyncRequest req) {
        return ResponseEntity.ok(ApiResponse.success(service.sync(req), "Đồng bộ enrollment thành công"));
    }
}
