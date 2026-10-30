package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.service.FaceService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/student/face")
@RequiredArgsConstructor
public class FaceController {

    private final FaceService service;

    @PostMapping("/enroll")
    @PreAuthorize("hasAnyRole('STUDENT','ADMIN')")
    public ResponseEntity<ApiResponse<Map<String,Object>>> enroll(@RequestParam("file") MultipartFile file) {
        if (file.isEmpty()) throw new IllegalArgumentException("Vui lòng chọn ảnh khuôn mặt");
        return ResponseEntity.ok(ApiResponse.success(service.enroll(file), "Đăng ký khuôn mặt thành công"));
    }

    @PostMapping("/verify")
    @PreAuthorize("hasAnyRole('STUDENT','ADMIN')")
    public ResponseEntity<ApiResponse<Map<String,Object>>> verify(@RequestParam("file") MultipartFile file) {
        if (file.isEmpty()) throw new IllegalArgumentException("Vui lòng chọn ảnh");
        return ResponseEntity.ok(ApiResponse.success(service.verify(file)));
    }

    @GetMapping("/status")
    @PreAuthorize("hasAnyRole('STUDENT','ADMIN')")
    public ResponseEntity<ApiResponse<Map<String,Object>>> status() {
        return ResponseEntity.ok(ApiResponse.success(service.getStatus()));
    }
}
