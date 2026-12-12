package com.aface.attendance.controller;

import com.aface.attendance.dto.request.StudentImportConfirmRequest;
import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.dto.response.StudentImportPreviewResponse;
import com.aface.attendance.service.StudentImportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/students")
@RequiredArgsConstructor
public class StudentImportController {

    private final StudentImportService importService;

    @PostMapping("/import")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<StudentImportPreviewResponse>> preview(@RequestParam("file") MultipartFile file, @RequestParam(defaultValue = "false") boolean course,
            @ModelAttribute StudentImportService.QuickImport quick) {
        if (file.isEmpty()) throw new IllegalArgumentException("Vui lòng chọn file Excel");
        String name = file.getOriginalFilename() != null ? file.getOriginalFilename() : "";
        if (!name.endsWith(".xlsx") && !name.endsWith(".xls")) throw new IllegalArgumentException("Chỉ hỗ trợ file .xlsx hoặc .xls");
        var data = importService.preview(file, course, quick);
        return ResponseEntity.ok(ApiResponse.success(data, "Đọc " + data.getTotalRows() + " dòng, " + data.getValidRows() + " hợp lệ, " + data.getErrorRows() + " lỗi"));
    }

    @PostMapping("/import/confirm")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Map<String,Object>>> confirm(@RequestBody StudentImportConfirmRequest req, @RequestHeader(value = "X-Filename", required = false) String filename, @RequestParam(defaultValue = "false") boolean course,
            @ModelAttribute StudentImportService.QuickImport quick) {
        var data = importService.confirm(req, filename != null ? filename : "students.xlsx", course, quick);
        return ResponseEntity.ok(ApiResponse.success(data, course ? "Đã thêm " + data.get("total") + " lượt sinh viên vào lớp học phần" : "Import sinh viên thành công: tạo " + data.get("created") + ", cập nhật " + data.get("updated")));
    }
}
