package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.service.AttendanceRequestService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.*;

@RestController @RequiredArgsConstructor
public class AttendanceRequestController {
    private final AttendanceRequestService service;
    public record Decision(boolean approve, String reason, String attendanceStatus) {}
    @GetMapping("/api/student/requests") @PreAuthorize("hasRole('STUDENT')")
    public ApiResponse<List<Map<String,Object>>> studentList() { return ApiResponse.success(service.studentList()); }
    @PostMapping(value="/api/student/requests", consumes=MediaType.MULTIPART_FORM_DATA_VALUE) @PreAuthorize("hasRole('STUDENT')")
    public ApiResponse<Void> create(@RequestParam UUID scheduleId, @RequestParam(required=false) UUID sessionId, @RequestParam String type, @RequestParam String reason, @RequestParam(required=false) MultipartFile attachment) throws IOException {
        service.create(scheduleId, sessionId, type, reason, attachment); return ApiResponse.success(null);
    }
    @GetMapping("/api/teacher/requests") @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public ApiResponse<List<Map<String,Object>>> teacherList() { return ApiResponse.success(service.teacherList()); }
    @PostMapping("/api/teacher/requests/{id}/decision") @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public ApiResponse<Void> decide(@PathVariable UUID id, @RequestBody Decision input) { service.decide(id,input.approve(),input.reason(),input.attendanceStatus()); return ApiResponse.success(null); }
    @GetMapping("/api/student/requests/{id}/attachment") @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<byte[]> studentAttachment(@PathVariable UUID id) { return download(service.attachment(id,false)); }
    @GetMapping("/api/teacher/requests/{id}/attachment") @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    public ResponseEntity<byte[]> teacherAttachment(@PathVariable UUID id) { return download(service.attachment(id,true)); }
    private ResponseEntity<byte[]> download(AttendanceRequestService.Attachment attachment) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).header("X-Content-Type-Options","nosniff")
                .contentType(MediaType.parseMediaType(attachment.type()))
                .header(HttpHeaders.CONTENT_DISPOSITION,ContentDisposition.attachment().filename(attachment.name(),StandardCharsets.UTF_8).build().toString()).body(attachment.bytes());
    }
}
