package com.aface.attendance.service;

import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import com.aface.attendance.util.QrTokenUtil;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import java.time.Instant;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AttendanceQrValidationTest {
    final UUID scheduleId = UUID.randomUUID(), sessionId = UUID.randomUUID(), classId = UUID.randomUUID(), studentId = UUID.randomUUID(), userId = UUID.randomUUID();
    final AttendanceSessionRepository sessions = mock(AttendanceSessionRepository.class);
    final AttendanceRecordRepository records = mock(AttendanceRecordRepository.class);
    final StudentRepository students = mock(StudentRepository.class);
    final EnrollmentRepository enrollments = mock(EnrollmentRepository.class);
    final ScheduleRepository schedules = mock(ScheduleRepository.class);
    final QrTokenUtil qr = mock(QrTokenUtil.class);
    final AttendancePolicyService policy = mock(AttendancePolicyService.class);
    final AttendanceService service = new AttendanceService(sessions, records, mock(AttendanceImageRepository.class), mock(AttendanceAdjustmentRepository.class), students, enrollments, schedules, mock(RoomRepository.class), qr, mock(GpsService.class), mock(FaceService.class), mock(AttendanceEventPublisher.class), policy, mock(AttendanceReviewService.class), mock(org.springframework.transaction.PlatformTransactionManager.class), mock(jakarta.persistence.EntityManager.class));
    final AttendanceSession session = AttendanceSession.builder().id(sessionId).scheduleId(scheduleId).courseClassId(classId).status("OPEN").qrTokenHash("valid").qrExpiresAt(Instant.now().plusSeconds(60)).build();

    @BeforeEach void setup() {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(User.builder().id(userId).build(), null, List.of()));
        when(qr.validateAndGetSessionId("valid")).thenReturn(sessionId);
        when(sessions.findById(sessionId)).thenReturn(Optional.of(session));
        when(schedules.findById(scheduleId)).thenReturn(Optional.of(Schedule.builder().id(scheduleId).build()));
        when(students.findByUserId(userId)).thenReturn(Optional.of(Student.builder().id(studentId).build()));
        when(enrollments.existsByStudentIdAndCourseClassId(studentId, classId)).thenReturn(true);
    }
    @AfterEach void clearAuth() { SecurityContextHolder.clearContext(); }

    @Test void enrolledStudentCanValidateCurrentQr() {
        var result = service.validateQr(scheduleId, "valid");
        assertEquals(true, result.get("valid"));
        assertEquals(session.getQrExpiresAt(), result.get("expiresAt"));
        verify(records).findBySessionIdAndStudentId(sessionId, studentId);
    }
    @Test void rejectsWrongClassAndExpiredOrRotatedQr() {
        assertThrows(IllegalArgumentException.class, () -> service.validateQr(UUID.randomUUID(), "valid"));
        session.setQrExpiresAt(Instant.now().minusSeconds(1));
        assertThrows(IllegalArgumentException.class, () -> service.validateQr(scheduleId, "valid"));
        session.setQrExpiresAt(Instant.now().plusSeconds(60)); session.setQrTokenHash("new-token");
        assertThrows(IllegalArgumentException.class, () -> service.validateQr(scheduleId, "valid"));
    }
    @Test void rejectsNonMemberAndClosedSession() {
        when(enrollments.existsByStudentIdAndCourseClassId(studentId, classId)).thenReturn(false);
        assertThrows(IllegalArgumentException.class, () -> service.validateQr(scheduleId, "valid"));
        session.setStatus("CLOSED");
        assertThrows(IllegalArgumentException.class, () -> service.validateQr(scheduleId, "valid"));
    }

    @Test void completedOrManuallyAbsentStudentCannotStartANewScan() {
        var record = AttendanceRecord.builder().status("PRESENT").build();
        when(records.findBySessionIdAndStudentId(sessionId, studentId)).thenReturn(Optional.of(record));
        assertThrows(IllegalArgumentException.class, () -> service.validateQr(scheduleId, "valid"));
        record.setStatus("ABSENT"); record.setManualOverride(true);
        assertThrows(IllegalArgumentException.class, () -> service.validateQr(scheduleId, "valid"));
        record.setStatus("RETRY");
        assertEquals(true, service.validateQr(scheduleId, "valid").get("valid"));
    }

    @Test void scanStartHonorsAttendanceTimePolicy() {
        doThrow(new IllegalArgumentException("Closed window")).when(policy).requireAttendance(any(), eq(session));
        assertThrows(IllegalArgumentException.class, () -> service.validateQr(scheduleId, "valid"));
        verifyNoInteractions(enrollments);
    }
}
