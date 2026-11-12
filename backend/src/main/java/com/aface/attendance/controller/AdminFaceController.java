package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.service.FaceService;
import com.aface.attendance.repository.FaceProfileRepository;
import com.aface.attendance.repository.FaceReferenceImageRepository;
import com.aface.attendance.repository.StudentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;

@RestController
@RequestMapping("/api/admin/faces")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminFaceController {
    private final FaceService faceService;
    private final FaceProfileRepository profiles;
    private final FaceReferenceImageRepository images;
    private final StudentRepository students;

    @GetMapping("/students/{id}")
    public ResponseEntity<ApiResponse<Map<String, Object>>> studentFace(@PathVariable UUID id) {
        if (!students.existsById(id)) throw new IllegalArgumentException("Không tìm thấy sinh viên");
        boolean enrolled = profiles.findById(id).map(profile -> profile.getEmbedding() != null).orElse(false);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ApiResponse.success(Map.of("enrolled", enrolled, "hasImage", images.existsById(id))));
    }

    @GetMapping("/students/{id}/image")
    public ResponseEntity<byte[]> studentImage(@PathVariable UUID id) {
        return images.findById(id).map(image -> ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(MediaType.IMAGE_JPEG).body(image.getImageData()))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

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
