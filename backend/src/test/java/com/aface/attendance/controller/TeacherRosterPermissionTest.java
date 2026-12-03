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
    @InjectMocks TeacherClassController controller;

    @Test void disabledPermissionBlocksBothMutations() {
        var id = UUID.randomUUID(); var student = UUID.randomUUID();
        when(policy.get()).thenReturn(new AttendanceSettings());
        assertThrows(ResponseStatusException.class, () -> controller.enroll(id, new UniversityService.EnrollmentInput(List.of("SV01"), "REGULAR")));
        assertThrows(ResponseStatusException.class, () -> controller.withdraw(id, student, new TeacherClassController.WithdrawalInput("reason")));
        verifyNoInteractions(university);
    }
    @Test void unassignedClassIsRejectedEvenWhenEnabled() {
        var id = UUID.randomUUID();
        doThrow(new ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN)).when(access).requireClass(id);
        assertThrows(ResponseStatusException.class, () -> controller.withdraw(id, UUID.randomUUID(), new TeacherClassController.WithdrawalInput("reason")));
        verifyNoInteractions(policy, university);
    }
    @Test void enabledPermissionDelegatesAfterClassCheck() {
        var id = UUID.randomUUID(); var student = UUID.randomUUID(); var settings = new AttendanceSettings();
        settings.setTeacherRosterManagementEnabled(true);
        when(policy.get()).thenReturn(settings);
        controller.withdraw(id, student, new TeacherClassController.WithdrawalInput("reason"));
        verify(access).requireClass(id);
        verify(university).withdraw(id, student, "reason");
    }
}
