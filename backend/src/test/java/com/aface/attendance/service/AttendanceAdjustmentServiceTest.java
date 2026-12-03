package com.aface.attendance.service;

import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.util.Optional;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AttendanceAdjustmentServiceTest {
    final AttendanceSessionRepository sessions = mock(AttendanceSessionRepository.class);
    final AttendanceRecordRepository records = mock(AttendanceRecordRepository.class);
    final EnrollmentRepository enrollments = mock(EnrollmentRepository.class);
    final AttendanceAdjustmentRepository adjustments = mock(AttendanceAdjustmentRepository.class);
    final TeacherAccessService access = mock(TeacherAccessService.class);
    final AttendanceEventPublisher events = mock(AttendanceEventPublisher.class);
    final AttendanceAdjustmentService service = new AttendanceAdjustmentService(sessions, records, enrollments, adjustments, access, events, mock(org.springframework.jdbc.core.JdbcTemplate.class));
    final UUID sessionId = UUID.randomUUID(), studentId = UUID.randomUUID(), classId = UUID.randomUUID(), actorId = UUID.randomUUID();

    @Test void savesCorrectionAndAuditWithoutDestroyingOriginalEvidence() {
        var session = AttendanceSession.builder().id(sessionId).courseClassId(classId).status("CLOSED").build();
        var record = AttendanceRecord.builder().id(UUID.randomUUID()).studentId(studentId).sessionId(sessionId).status("PRESENT").faceConfidence(0.9).build();
        when(sessions.findByIdForUpdate(sessionId)).thenReturn(Optional.of(session));
        when(records.findBySessionIdAndStudentId(sessionId, studentId)).thenReturn(Optional.of(record));
        when(access.currentUser()).thenReturn(User.builder().id(actorId).role("TEACHER").build());
        service.adjust(sessionId, studentId, "ABSENT", " Nghi gian dối ");
        assertEquals("ABSENT", record.getStatus());
        assertEquals(0.9, record.getFaceConfidence());
        assertTrue(record.getManualOverride());
        assertEquals("Nghi gian dối", record.getManualReason());
        verify(adjustments).save(argThat(a -> a.getRecordId().equals(record.getId()) && a.getActorId().equals(actorId) && a.getPreviousStatus().equals("PRESENT") && a.getNewStatus().equals("ABSENT")));
        verify(events).afterCommit(eq(sessionId), anyMap());
    }

    @Test void rejectsOtherTeachersAndStudentsOutsideRoster() {
        when(sessions.findByIdForUpdate(sessionId)).thenReturn(Optional.of(AttendanceSession.builder().id(sessionId).courseClassId(classId).status("OPEN").build()));
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(access).requireClass(classId);
        assertThrows(ResponseStatusException.class, () -> service.adjust(sessionId, studentId, "PRESENT", "Đã xác minh"));
        verifyNoInteractions(records, adjustments, events);
        doNothing().when(access).requireClass(classId);
        assertThrows(IllegalArgumentException.class, () -> service.adjust(sessionId, studentId, "PRESENT", "Đã xác minh"));
        verify(records, never()).save(any());
        verifyNoInteractions(adjustments, events);
    }

    @Test void validatesStatusAndReason() {
        assertThrows(IllegalArgumentException.class, () -> service.adjust(sessionId, studentId, "PENDING", "Lý do"));
        assertThrows(IllegalArgumentException.class, () -> service.adjust(sessionId, studentId, "ABSENT", "  "));
        assertThrows(IllegalArgumentException.class, () -> service.adjust(sessionId, studentId, null, "Lý do"));
        verifyNoInteractions(sessions, records);
    }
}
