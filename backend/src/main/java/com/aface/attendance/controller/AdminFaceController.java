package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.service.FaceService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/admin/faces")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminFaceController {
    private final FaceService faceService;

    @PostMapping("/enroll")
    public ResponseEntity<ApiResponse<Map<String, Object>>> enroll(@RequestParam("mssv") String mssv, @RequestParam("file") MultipartFile file) {
        if (file.isEmpty()) throw new IllegalArgumentException("Vui lòng chọn ảnh khuôn mặt");
        return ResponseEntity.ok(ApiResponse.success(faceService.enrollForMssv(mssv, file), "Đã tạo hồ sơ khuôn mặt"));
    }

    @PostMapping("/import-zip")
    public ResponseEntity<ApiResponse<Map<String, Object>>> importZip(@RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(ApiResponse.success(faceService.importZip(file), "Đã xử lý file ZIP ảnh khuôn mặt"));
    }
}
