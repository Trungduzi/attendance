package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.entity.ImportHistory;
import com.aface.attendance.entity.ImportHistoryDetail;
import com.aface.attendance.service.ImportHistoryService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin/imports")
@RequiredArgsConstructor
public class ImportHistoryController {

    private final ImportHistoryService service;

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<List<ImportHistory>>> list(@RequestParam(value = "type", required = false) String type) {
        return ResponseEntity.ok(ApiResponse.success(service.list(type)));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<List<ImportHistoryDetail>>> details(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(service.details(id)));
    }

    @PostMapping("/{id}/rollback")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Map<String,Object>>> rollback(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(service.rollback(id), "Rollback thành công"));
    }
}
