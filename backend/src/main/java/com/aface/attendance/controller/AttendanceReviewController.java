package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.service.AttendanceReviewService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequiredArgsConstructor
public class AttendanceReviewController {
    private final AttendanceReviewService service;
    @GetMapping("/api/student/attendance/reviews")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<?> student(@RequestParam UUID scheduleId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success(service.listStudent(scheduleId)));
    }
    @GetMapping("/api/teacher/sessions/{sessionId}/reviews")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public ResponseEntity<?> teacher(@PathVariable UUID sessionId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.success(service.listTeacher(sessionId)));
    }
    @GetMapping("/api/teacher/attendance/reviews/{id}/image")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public ResponseEntity<byte[]> image(@PathVariable UUID id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.IMAGE_JPEG).body(service.image(id));
    }
    public record Decision(String decision,String reason) {}
    @PostMapping("/api/teacher/attendance/reviews/{id}")
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public ResponseEntity<?> decide(@PathVariable UUID id,@RequestBody Decision body) {
        service.decide(id,body.decision(),body.reason());
        return ResponseEntity.ok(ApiResponse.success(Map.of("updated",true)));
    }
}
