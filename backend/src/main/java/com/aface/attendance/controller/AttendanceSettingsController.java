package com.aface.attendance.controller;
import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.entity.AttendanceSettings;
import com.aface.attendance.service.AttendancePolicyService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
@RestController
@RequestMapping("/api/admin/attendance-settings")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AttendanceSettingsController {
    private final AttendancePolicyService policy;
    public record SettingsRequest(Boolean manualOpenEnabled, Integer minutesBeforeStart, Integer minutesAfterStart, Boolean reopenEnabled, Integer reopenWithinDays, Integer reopenDurationMinutes, Integer maxReopens) {}
    @GetMapping public ApiResponse<AttendanceSettings> get() { return ApiResponse.success(policy.get()); }
    @PutMapping public ApiResponse<AttendanceSettings> update(@RequestBody SettingsRequest r) {
        return ApiResponse.success(policy.update(r.manualOpenEnabled(), r.minutesBeforeStart(), r.minutesAfterStart(), r.reopenEnabled(), r.reopenWithinDays(), r.reopenDurationMinutes(), r.maxReopens()), "Đã lưu cấu hình điểm danh");
    }
}
