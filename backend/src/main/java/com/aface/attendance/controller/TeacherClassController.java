package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.service.TeacherClassService;
import com.aface.attendance.service.TeacherAccessService;
import com.aface.attendance.service.AttendancePolicyService;
import com.aface.attendance.service.EnrollmentImportService;
import com.aface.attendance.service.UniversityService;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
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
    private final TeacherAccessService access;
    private final AttendancePolicyService policy;
    private final UniversityService university;
    private final EnrollmentImportService enrollmentImport;
    private void requireRosterPermission(UUID classId) {
        access.requireClass(classId);
        if (!policy.get().isTeacherRosterManagementEnabled())
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Quản trị viên chưa cho phép giảng viên thay đổi danh sách lớp.");
    }
    public record WithdrawalInput(String reason, String password) {}
    @GetMapping("/{id}/withdrawn")
    public Object withdrawn(@PathVariable UUID id) {
        requireRosterPermission(id);
        return ApiResponse.success(university.withdrawn(id));
    }
    @GetMapping("/{id}/roster-permission")
    public ApiResponse<Boolean> rosterPermission(@PathVariable UUID id) {
        access.requireClass(id);
        return ApiResponse.success(policy.get().isTeacherRosterManagementEnabled());
    }
    @PostMapping("/{id}/enrollments")
    public ApiResponse<Map<String, Object>> enroll(@PathVariable UUID id, @RequestBody UniversityService.EnrollmentInput input) {
        requireRosterPermission(id);
        return ApiResponse.success(university.enroll(id, input));
    }
    public record RosterMatch(String mssv, boolean active, boolean hasClass) {}
    public record RosterPreview(List<RosterMatch> existing, List<String> missing) {}

    @PostMapping("/{id}/enrollments/preview")
    public ApiResponse<RosterPreview> previewEnrollments(
            @PathVariable UUID id, @RequestBody EnrollmentImportService.PreviewInput input) {
        requireRosterPermission(id);
        var preview = enrollmentImport.preview(id, input);
        var matches = preview.existing().stream().map(row -> new RosterMatch(row.mssv(), row.active(),
            row.className() != null && !row.className().isBlank())).toList();
        return ApiResponse.success(new RosterPreview(matches, preview.missing()));
    }

    @PostMapping("/{id}/enrollments/{studentId}/restore")
    public Object restore(@PathVariable UUID id, @PathVariable UUID studentId) {
        requireRosterPermission(id);
        university.restore(id, studentId);
        return ApiResponse.success(null);
    }

    @PatchMapping("/{id}/enrollments/{studentId}/withdraw")
    public ApiResponse<Void> withdraw(@PathVariable UUID id, @PathVariable UUID studentId, @RequestBody WithdrawalInput input) {
        requireRosterPermission(id);
        university.withdraw(id, studentId, input.reason(), input.password());
        return ApiResponse.success(null);
    }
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
