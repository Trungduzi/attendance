package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.entity.LessonTimeSlot;
import com.aface.attendance.service.LessonTimeSlotService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/lesson-time-slots")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class LessonTimeSlotController {
    private final LessonTimeSlotService service;
    public record ImportRequest(List<LessonTimeSlotService.SlotInput> rows) {}
    @GetMapping public ApiResponse<List<LessonTimeSlot>> list() { return ApiResponse.success(service.list()); }
    @PostMapping public ApiResponse<Map<String, Integer>> save(@RequestBody ImportRequest request) {
        return ApiResponse.success(service.save(request.rows()), "Đã lưu khung giờ và đồng bộ lịch học");
    }
}
