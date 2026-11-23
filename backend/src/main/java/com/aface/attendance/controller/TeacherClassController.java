package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.service.TeacherClassService;
import com.aface.attendance.service.TeacherStudentAttendanceService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseEntity;
import org.springframework.http.MediaType;
import org.springframework.http.CacheControl;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/teacher/classes")
@PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
@RequiredArgsConstructor
public class TeacherClassController {
    private final TeacherClassService service;
    private final TeacherStudentAttendanceService studentAttendance;
    @GetMapping public ApiResponse<List<Map<String, Object>>> list() { return ApiResponse.success(service.list()); }
    @GetMapping("/{id}") public ApiResponse<Map<String, Object>> detail(@PathVariable UUID id) { return ApiResponse.success(service.detail(id)); }
    @GetMapping("/{classId}/students/{studentId}")
    public ApiResponse<Map<String, Object>> student(@PathVariable UUID classId, @PathVariable UUID studentId) { return ApiResponse.success(studentAttendance.detail(classId, studentId)); }
    @GetMapping("/{classId}/students/{studentId}/image")
    public ResponseEntity<byte[]> image(@PathVariable UUID classId, @PathVariable UUID studentId) {
        return studentAttendance.image(classId, studentId).map(data -> ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.IMAGE_JPEG).body(data))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
