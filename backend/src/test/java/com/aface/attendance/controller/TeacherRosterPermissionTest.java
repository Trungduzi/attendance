package com.aface.attendance.controller;

import com.aface.attendance.entity.AttendanceSettings;
import com.aface.attendance.service.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TeacherRosterPermissionTest {
    @Mock TeacherClassService service;
    @Mock TeacherStudentAttendanceService studentAttendance;
    @Mock TeacherAccessService access;
    @Mock AttendancePolicyService policy;
    @Mock UniversityService university;
    @Mock EnrollmentImportService enrollmentImport;
    @InjectMocks TeacherClassController controller;

    @Test void disabledPermissionBlocksPreviewAndMutations() {
        var id = UUID.randomUUID(); var student = UUID.randomUUID();
        when(policy.get()).thenReturn(new AttendanceSettings());
        assertThrows(ResponseStatusException.class, () -> controller.enroll(id, new UniversityService.EnrollmentInput(List.of("SV01"), "REGULAR")));
        assertThrows(ResponseStatusException.class, () -> controller.withdraw(id, student, new TeacherClassController.WithdrawalInput("reason", "pw")));
        assertThrows(ResponseStatusException.class, () -> controller.previewEnrollments(id, new EnrollmentImportService.PreviewInput(List.of("SV01"))));
        verifyNoInteractions(university, enrollmentImport);
    }
    @Test void unassignedClassIsRejectedEvenWhenEnabled() {
        var id = UUID.randomUUID();
        doThrow(new ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN)).when(access).requireClass(id);
        assertThrows(ResponseStatusException.class, () -> controller.withdraw(id, UUID.randomUUID(), new TeacherClassController.WithdrawalInput("reason", "pw")));
        assertThrows(ResponseStatusException.class, () -> controller.previewEnrollments(id, new EnrollmentImportService.PreviewInput(List.of("SV01"))));
        verifyNoInteractions(policy, university, enrollmentImport);
    }
    @Test void previewOnlyReturnsMatchFlagsForTeachers() {
        var id = UUID.randomUUID();
        var settings = new AttendanceSettings();
        settings.setTeacherRosterManagementEnabled(true);
        when(policy.get()).thenReturn(settings);
        var input = new EnrollmentImportService.PreviewInput(List.of("SV01", "SV02", "SV03"));
        when(enrollmentImport.preview(id, input)).thenReturn(new EnrollmentImportService.Preview(List.of(
            new EnrollmentImportService.Existing("SV01", "An", "A", "K1", true),
            new EnrollmentImportService.Existing("SV02", "Bình", null, "K1", false)), List.of("SV03")));
        var preview = controller.previewEnrollments(id, input).getData();
        verify(access).requireClass(id);
        assertEquals(List.of(new TeacherClassController.RosterMatch("SV01", true, true),
            new TeacherClassController.RosterMatch("SV02", false, false)), preview.existing());
        assertEquals(List.of("SV03"), preview.missing());
    }
    @Test void enabledPermissionDelegatesAfterClassCheck() {
        var id = UUID.randomUUID(); var student = UUID.randomUUID(); var settings = new AttendanceSettings();
        settings.setTeacherRosterManagementEnabled(true);
        when(policy.get()).thenReturn(settings);
        controller.withdraw(id, student, new TeacherClassController.WithdrawalInput("reason", "pw"));
        verify(access).requireClass(id);
        verify(university).withdraw(id, student, "reason", "pw");
    }
}
