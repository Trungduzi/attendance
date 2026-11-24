package com.aface.attendance.controller;

import com.aface.attendance.dto.request.TimetableImportConfirmRequest;
import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.dto.response.TimetableImportPreviewResponse;
import com.aface.attendance.service.TimetableImportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/timetable")
@RequiredArgsConstructor
public class TimetableImportController {

    private final TimetableImportService service;

    @PostMapping("/import")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<TimetableImportPreviewResponse>> preview(@RequestParam("file") MultipartFile file, @RequestParam(required=false) java.util.UUID termId) {
        if (file.isEmpty()) throw new IllegalArgumentException("Vui lòng chọn file Excel");
        String name = file.getOriginalFilename() != null ? file.getOriginalFilename() : "";
        if (!name.endsWith(".xlsx") && !name.endsWith(".xls")) throw new IllegalArgumentException("Chỉ hỗ trợ file .xlsx hoặc .xls");
        var data = service.preview(file, termId);
        return ResponseEntity.ok(ApiResponse.success(data, "Đọc " + data.getTotalRows() + " dòng, " + data.getValidRows() + " hợp lệ"));
    }

    @PostMapping("/import/confirm")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Map<String,Object>>> confirm(@RequestBody TimetableImportConfirmRequest req, @RequestHeader(value = "X-Filename", required = false) String filename) {
        var data = service.confirm(req, filename != null ? filename : "timetable.xlsx");
        return ResponseEntity.ok(ApiResponse.success(data, "Import TKB thành công: " + data.get("createdSchedules") + " lịch"));
    }
}
