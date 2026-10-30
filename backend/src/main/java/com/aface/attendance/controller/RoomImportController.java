package com.aface.attendance.controller;

import com.aface.attendance.dto.request.RoomImportConfirmRequest;
import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.dto.response.RoomImportPreviewResponse;
import com.aface.attendance.service.RoomImportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/admin/rooms")
@RequiredArgsConstructor
public class RoomImportController {

    private final RoomImportService service;

    @PostMapping("/import")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<RoomImportPreviewResponse>> preview(@RequestParam("file") MultipartFile file) {
        if (file.isEmpty()) throw new IllegalArgumentException("Vui lòng chọn file Excel");
        String name = file.getOriginalFilename() != null ? file.getOriginalFilename() : "";
        if (!name.endsWith(".xlsx") && !name.endsWith(".xls")) throw new IllegalArgumentException("Chỉ hỗ trợ file .xlsx hoặc .xls");
        var data = service.preview(file);
        return ResponseEntity.ok(ApiResponse.success(data, "Đọc " + data.getTotalRows() + " dòng, " + data.getValidRows() + " hợp lệ"));
    }

    @PostMapping("/import/confirm")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> confirm(@RequestBody RoomImportConfirmRequest req) {
        var data = service.confirm(req);
        return ResponseEntity.ok(ApiResponse.success(data, "Import phòng thành công: " + data.get("created") + " tạo mới, " + data.get("updated") + " cập nhật"));
    }
}
