package com.aface.attendance.controller;

import com.aface.attendance.dto.request.TeacherImportConfirmRequest;
import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.dto.response.TeacherImportPreviewResponse;
import com.aface.attendance.service.TeacherImportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/teachers")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class TeacherImportController {
    private final TeacherImportService service;
    @PostMapping("/import")
    public ResponseEntity<ApiResponse<TeacherImportPreviewResponse>> preview(@RequestParam("file") MultipartFile file) {
        if (file.isEmpty()) throw new IllegalArgumentException("Vui lòng chọn file Excel");
        var data = service.preview(file);
        return ResponseEntity.ok(ApiResponse.success(data, "Đã đọc " + data.getTotalRows() + " dòng giảng viên"));
    }
    @PostMapping("/import/confirm")
    public ResponseEntity<ApiResponse<Map<String, Object>>> confirm(@RequestBody TeacherImportConfirmRequest request) {
        var data = service.confirm(request);
        return ResponseEntity.ok(ApiResponse.success(data, "Đã nhập giảng viên thành công"));
    }
}
