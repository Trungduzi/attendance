package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.service.TeacherClassService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/teacher/classes")
@PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
@RequiredArgsConstructor
public class TeacherClassController {
    private final TeacherClassService service;
    @GetMapping public ApiResponse<List<Map<String, Object>>> list() { return ApiResponse.success(service.list()); }
    @GetMapping("/{id}") public ApiResponse<Map<String, Object>> detail(@PathVariable UUID id) { return ApiResponse.success(service.detail(id)); }
}
