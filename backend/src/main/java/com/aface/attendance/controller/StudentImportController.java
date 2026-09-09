package com.aface.attendance.controller;

import com.aface.attendance.dto.request.StudentImportConfirmRequest;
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
    public ResponseEntity<StudentImportPreviewResponse> preview(@RequestParam("file") MultipartFile file) {
        if (file.isEmpty()) throw new IllegalArgumentException("File rỗng");
        String name = file.getOriginalFilename() != null ? file.getOriginalFilename() : "";
        if (!name.endsWith(".xlsx") && !name.endsWith(".xls")) throw new IllegalArgumentException("Chỉ hỗ trợ .xlsx/.xls");
        return ResponseEntity.ok(importService.preview(file));
    }

    @PostMapping("/import/confirm")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> confirm(@RequestBody StudentImportConfirmRequest req, @RequestHeader(value = "X-Filename", required = false) String filename) {
        return ResponseEntity.ok(importService.confirm(req, filename != null ? filename : "students.xlsx"));
    }
}
