package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.repository.AcademicTermRepository;
import com.aface.attendance.service.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController @RequestMapping("/api/admin/academic") @RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class UniversityController {
    private final UniversityService service;
    private final EnrollmentImportService enrollmentImport;
    private final UniversityQueryService queries;
    private final AcademicTermRepository terms;
    private final AttendanceReconciliationService reconciliation;
    @PostMapping("/students")
    public Object createStudent(@jakarta.validation.Valid @RequestBody UniversityService.StudentInput input) {
        service.createStudent(input);
        return ApiResponse.success(null);
    }

    @PostMapping("/teachers")
    public ApiResponse<Void> createTeacher(@jakarta.validation.Valid @RequestBody UniversityService.TeacherInput input) {
        service.createTeacher(input);
        return ApiResponse.success(null);
    }

    @PatchMapping("/students/{id}/administrative-class")
    public Object assignGroup(@PathVariable UUID id, @RequestBody UniversityService.GroupInput input) {
        service.assignGroup(id, input);
        return ApiResponse.success(null);
    }

    @GetMapping("/terms") public Object terms() { return ApiResponse.success(terms.findAllByOrderByStartDateDescNameAsc()); }
    @PostMapping("/terms") public Object createTerm(@RequestBody UniversityService.TermInput input) { return ApiResponse.success(service.createTerm(input)); }
    @PutMapping("/terms/{id}") public Object updateTerm(@PathVariable UUID id,@RequestBody UniversityService.TermInput input) { return ApiResponse.success(service.updateTerm(id,input)); }
    public record ClosedInput(boolean closed) {}
    @PatchMapping("/terms/{id}") public Object close(@PathVariable UUID id,@RequestBody ClosedInput input) { return ApiResponse.success(service.closeTerm(id,input.closed())); }
    @GetMapping("/lookups") public Object lookups() { return ApiResponse.success(queries.lookups()); }
    @GetMapping("/administrative-classes") public Object groups(@RequestParam(defaultValue="") String q,@RequestParam(defaultValue="") String cohort,@RequestParam(defaultValue="0") int page) { return ApiResponse.success(queries.administrativeClasses(q,cohort,page)); }
    @GetMapping("/classes") public Object classes(@RequestParam(required=false) String year,@RequestParam(required=false) String termId,@RequestParam(required=false) String q,@RequestParam(required=false) String teacherId,@RequestParam(required=false) String cohort,@RequestParam(required=false) String state,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="25") int size) { return ApiResponse.success(queries.classes(year,termId,q,teacherId,cohort,state,page,size)); }
    @PostMapping("/classes") public Object createClass(@RequestBody UniversityService.ClassInput input) { return ApiResponse.success(service.saveClass(null,input)); }
    @PutMapping("/classes/{id}") public Object updateClass(@PathVariable UUID id,@RequestBody UniversityService.ClassInput input) { return ApiResponse.success(service.saveClass(id,input)); }
    public record CompletionInput(@jakarta.validation.constraints.NotNull Boolean completed) {}
    @PatchMapping("/classes/{id}/completion")
    public Object setCompleted(@PathVariable UUID id, @jakarta.validation.Valid @RequestBody CompletionInput input) {
        return ApiResponse.success(service.setCompleted(id, input.completed()));
    }
    @GetMapping("/classes/{id}") public Object detail(@PathVariable UUID id,@RequestParam(defaultValue="") String q,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="50") int size) { return ApiResponse.success(queries.detail(id,q,page,size)); }
    @PostMapping("/classes/{id}/enrollments") public Object enroll(@PathVariable UUID id,@RequestBody UniversityService.EnrollmentInput input) { return ApiResponse.success(service.enroll(id,input)); }
    @PostMapping("/classes/{id}/enrollments/preview")
    public ApiResponse<EnrollmentImportService.Preview> previewEnrollments(
            @PathVariable UUID id, @RequestBody EnrollmentImportService.PreviewInput input) {
        return ApiResponse.success(enrollmentImport.preview(id, input));
    }

    @PostMapping("/classes/{id}/enrollments/confirm")
    public ApiResponse<Map<String, Object>> confirmEnrollments(
            @PathVariable UUID id, @jakarta.validation.Valid @RequestBody EnrollmentImportService.ConfirmInput input) {
        return ApiResponse.success(enrollmentImport.confirm(id, input));
    }

    public record ReasonInput(String reason, String password) {}
    @PostMapping("/classes/{id}/enrollments/{studentId}/restore")
    public Object restore(@PathVariable UUID id, @PathVariable UUID studentId) {
        service.restore(id, studentId);
        return ApiResponse.success(null);
    }
    @PostMapping("/classes/{id}/lessons")
    public Object addLesson(@PathVariable UUID id, @RequestBody UniversityService.LessonInput input) {
        service.addLesson(id, input);
        return ApiResponse.success(null, "Đã thêm buổi học");
    }
    @PostMapping("/classes/{id}/lessons/batch")
    public Object addLessons(@PathVariable UUID id, @RequestBody UniversityService.LessonBatchInput input) {
        service.addLessons(id, input);
        return ApiResponse.success(null, "Đã thêm " + input.dates().size() + " buổi học");
    }
    @PatchMapping("/classes/{id}/lessons")
    public Object updateLessons(@PathVariable UUID id, @RequestBody UniversityService.LessonPatchInput input) {
        service.updateLessons(id, input);
        return ApiResponse.success(null, "Đã cập nhật thời khóa biểu");
    }
    @DeleteMapping("/classes/{id}/lessons")
    public Object deleteLessons(@PathVariable UUID id, @RequestBody UniversityService.LessonDeleteInput input) {
        service.deleteLessons(id, input);
        return ApiResponse.success(null, "Đã xóa " + input.scheduleIds().size() + " buổi học");
    }
    @PatchMapping("/classes/{id}/enrollments/{studentId}/withdraw") public Object withdraw(@PathVariable UUID id,@PathVariable UUID studentId,@RequestBody ReasonInput input) { service.withdraw(id,studentId,input.reason(), input.password()); return ApiResponse.success(null); }
    @GetMapping("/classes/{id}/audit") public Object audit(@PathVariable UUID id) { return ApiResponse.success(queries.audit(id)); }
    @PostMapping("/classes/{id}/schedules/{scheduleId}/reconcile") public Object reconcile(@PathVariable UUID id,@PathVariable UUID scheduleId,@RequestBody AttendanceReconciliationService.Input input) { return ApiResponse.success(Map.of("sessionId",reconciliation.reconcile(id,scheduleId,input))); }
    @GetMapping("/classes/{id}/export") public ResponseEntity<byte[]> export(@PathVariable UUID id) { return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=class-attendance.xlsx").contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")).body(queries.export(id)); }
}
