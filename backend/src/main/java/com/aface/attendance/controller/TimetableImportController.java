package com.aface.attendance.controller;

import com.aface.attendance.dto.request.TimetableImportConfirmRequest;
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
    public ResponseEntity<TimetableImportPreviewResponse> preview(@RequestParam("file") MultipartFile file) {
        if (file.isEmpty()) throw new IllegalArgumentException("File rỗng");
        String name = file.getOriginalFilename() != null ? file.getOriginalFilename() : "";
        if (!name.endsWith(".xlsx") && !name.endsWith(".xls")) throw new IllegalArgumentException("Chỉ hỗ trợ .xlsx/.xls");
        return ResponseEntity.ok(service.preview(file));
    }

    @PostMapping("/import/confirm")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> confirm(@RequestBody TimetableImportConfirmRequest req, @RequestHeader(value = "X-Filename", required = false) String filename) {
        return ResponseEntity.ok(service.confirm(req, filename != null ? filename : "timetable.xlsx"));
    }
}
