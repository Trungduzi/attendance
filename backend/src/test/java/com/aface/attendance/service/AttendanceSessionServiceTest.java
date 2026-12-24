package com.aface.attendance.service;

import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import com.aface.attendance.util.QrTokenUtil;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AttendanceSessionServiceTest {
    @Mock AttendanceSessionRepository sessionRepo;
    @Mock AttendanceRecordRepository recordRepo;
    @Mock ScheduleRepository scheduleRepo;
    @Mock CourseClassRepository classRepo;
    @Mock CourseRepository courseRepo;
    @Mock RoomRepository roomRepo;
    @Mock EnrollmentRepository enrollmentRepo;
    @Mock QrTokenUtil qrTokenUtil;
    @Mock TeacherAccessService access;
    @Mock ReportService reports;
    @Mock AttendanceEventPublisher events;
    @Mock AttendancePolicyService policy;
    @Mock UniversityService university;
    @Mock AttendanceSessionAuditService audit;
    @InjectMocks AttendanceSessionService service;

    final UUID classId = UUID.randomUUID();
    final UUID scheduleId = UUID.randomUUID();
    final UUID sessionId = UUID.randomUUID();
    final UUID courseId = UUID.randomUUID();
    final Schedule schedule = Schedule.builder().id(scheduleId).courseClassId(classId)
            .date(LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"))).endTime(java.time.LocalTime.MAX).startTiet(1).endTiet(3).build();
    final AttendanceSession session = AttendanceSession.builder().id(sessionId).scheduleId(scheduleId)
            .courseClassId(classId).status("OPEN").startedAt(Instant.now()).autoCloseAt(Instant.now().plusSeconds(1800)).qrTokenHash("old").build();

    @BeforeEach void configurePolicy() {
        lenient().when(policy.attendanceAllowed(any(), any())).thenAnswer(call -> {
            Schedule s = call.getArgument(0); AttendanceSession a = call.getArgument(1);
            return AttendanceDate.isToday(s) && "OPEN".equals(a.getStatus()) && a.getAutoCloseAt() != null && a.getAutoCloseAt().isAfter(Instant.now());
        });
        lenient().doAnswer(call -> {
            Schedule s = call.getArgument(0); AttendanceSession a = call.getArgument(1);
            if (!AttendanceDate.isToday(s) || a.getAutoCloseAt() == null || !a.getAutoCloseAt().isAfter(Instant.now())) throw new IllegalArgumentException();
            return null;
        }).when(policy).requireAttendance(any(), any());
        var settings = new AttendanceSettings(); settings.setReopenDurationMinutes(30);
        lenient().when(policy.requireReopen(any(), any())).thenReturn(settings);
    }

    void stubSummary() {
        when(scheduleRepo.findById(scheduleId)).thenReturn(Optional.of(schedule));
        when(classRepo.findById(classId)).thenReturn(Optional.of(CourseClass.builder().id(classId).courseId(courseId).code("CNTT01").build()));
    }

    @Test void closingReopenedSessionDoesNotAddNewEnrollmentsToOldRoster() {
        session.setRosterFrozen(true);
        when(sessionRepo.findByIdForUpdate(sessionId)).thenReturn(Optional.of(session));
        stubSummary();
        service.close(sessionId);
        assertTrue(session.isRosterFrozen()); assertEquals("CLOSED",session.getStatus());
        verifyNoInteractions(enrollmentRepo);
        verify(recordRepo).saveAll(argThat(rows -> !rows.iterator().hasNext()));
    }

    @Test void repeatCreateReturnsExistingSessionWithoutResettingQrOrRecords() {
        when(scheduleRepo.findByIdForUpdate(scheduleId)).thenReturn(Optional.of(schedule));
        when(sessionRepo.findByScheduleIdOrderByStartedAtDesc(scheduleId)).thenReturn(List.of(session));
        stubSummary();
        var result = service.create(scheduleId);
        assertEquals(sessionId, result.get("sessionId"));
        assertEquals("old", result.get("qrToken"));
        verify(sessionRepo, never()).save(any());
        verify(qrTokenUtil, never()).generate(any());
        verifyNoInteractions(audit);
    }

    @Test void completedScheduleDoesNotCreateAnotherSession() {
        session.setStatus("CLOSED");
        when(scheduleRepo.findByIdForUpdate(scheduleId)).thenReturn(Optional.of(schedule));
        when(sessionRepo.findByScheduleIdOrderByStartedAtDesc(scheduleId)).thenReturn(List.of(session));
        stubSummary();
        assertEquals("CLOSED", service.create(scheduleId).get("status"));
        verify(sessionRepo, never()).save(any());
        verify(qrTokenUtil, never()).generate(any());
    }

    @Test void createStoresActorScheduleAndFreshQr() {
        when(scheduleRepo.findByIdForUpdate(scheduleId)).thenReturn(Optional.of(schedule));
        var actor = User.builder().id(UUID.randomUUID()).role("TEACHER").build();
        when(access.currentUser()).thenReturn(actor);
        when(qrTokenUtil.generate(any())).thenReturn("fresh-qr");
        when(qrTokenUtil.getExpirationSeconds()).thenReturn(30L);
        stubSummary();
        var result = service.create(scheduleId);
        assertEquals(AttendancePolicyService.end(schedule), result.get("autoCloseAt"));
        verify(sessionRepo).save(argThat(s -> actor.getId().equals(s.getCreatedBy()) && scheduleId.equals(s.getScheduleId())
                && classId.equals(s.getCourseClassId()) && s.getQrExpiresAt().isAfter(Instant.now())));
        assertEquals("fresh-qr", result.get("qrToken"));
        verify(audit).record(argThat(s -> s.getId().equals(result.get("sessionId"))), eq("OPEN"), eq(actor), any(Instant.class));
    }

    @Test void cannotCreateForAnotherDay() {
        schedule.setDate(schedule.getDate().plusDays(1));
        when(scheduleRepo.findByIdForUpdate(scheduleId)).thenReturn(Optional.of(schedule));
        assertThrows(IllegalArgumentException.class, () -> service.create(scheduleId));
        verify(sessionRepo, never()).save(any());
    }

    @Test void oldOpenSessionCannotBeReopenedOrRefreshQr() {
        schedule.setDate(schedule.getDate().minusDays(13));
        when(scheduleRepo.findByIdForUpdate(scheduleId)).thenReturn(Optional.of(schedule));
        when(sessionRepo.findByScheduleIdOrderByStartedAtDesc(scheduleId)).thenReturn(List.of(session));
        when(sessionRepo.findByIdForUpdate(sessionId)).thenReturn(Optional.of(session));
        when(scheduleRepo.findById(scheduleId)).thenReturn(Optional.of(schedule));
        assertThrows(IllegalArgumentException.class, () -> service.create(scheduleId));
        assertThrows(IllegalArgumentException.class, () -> service.refreshQr(sessionId));
        verify(qrTokenUtil, never()).generate(any());
        verify(sessionRepo, never()).save(any());
    }

    @Test void oldOpenSessionDoesNotExposeQr() {
        schedule.setDate(schedule.getDate().minusDays(13));
        when(sessionRepo.findById(sessionId)).thenReturn(Optional.of(session));
        stubSummary();
        var result = service.getSession(sessionId);
        var info = (Map<?, ?>) result.get("session");
        assertEquals(false, info.get("attendanceAllowed"));
        assertNull(info.get("qrToken"));
    }

    @Test void cannotMutateAnotherTeachersSession() {
        when(sessionRepo.findByIdForUpdate(sessionId)).thenReturn(Optional.of(session));
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(access).requireClass(classId);
        assertThrows(ResponseStatusException.class, () -> service.close(sessionId));
        assertThrows(ResponseStatusException.class, () -> service.refreshQr(sessionId));
        verifyNoInteractions(recordRepo, events);
        verify(sessionRepo, never()).save(any());
    }

    @Test void closingPersistsOnlyMissingStudentsAndCountsPresentSeparately() {
        UUID presentId = UUID.randomUUID();
        UUID absentId = UUID.randomUUID();
        var records = new ArrayList<>(List.of(AttendanceRecord.builder().id(UUID.randomUUID()).studentId(presentId).sessionId(sessionId).status("PRESENT").build()));
        when(sessionRepo.findByIdForUpdate(sessionId)).thenReturn(Optional.of(session));
        when(recordRepo.findBySessionId(sessionId)).thenReturn(records);
        when(enrollmentRepo.findByCourseClassId(classId)).thenReturn(List.of(
                Enrollment.builder().studentId(presentId).courseClassId(classId).build(),
                Enrollment.builder().studentId(absentId).courseClassId(classId).build()));
        when(recordRepo.saveAll(anyList())).thenAnswer(call -> {
            List<AttendanceRecord> saved = call.getArgument(0);
            records.addAll(saved);
            return saved;
        });
        stubSummary();
        var result = service.close(sessionId);
        assertEquals("CLOSED", result.get("status"));
        assertEquals(1L, result.get("presentCount"));
        assertEquals(2, result.get("totalCount"));
        assertEquals(2, records.size());
        assertEquals("ABSENT", records.getLast().getStatus());
        assertEquals(absentId, records.getLast().getStudentId());
        assertNull(records.getLast().getFaceConfidence());
        assertNull(session.getQrTokenHash());
        assertNull(session.getQrExpiresAt());
        Instant closedAt = session.getClosedAt();
        service.close(sessionId);
        assertEquals(closedAt, session.getClosedAt());
        verify(recordRepo, times(1)).saveAll(anyList());
        verify(events, times(1)).afterCommit(eq(sessionId), anyMap());
        verify(audit, times(1)).record(eq(session), eq("CLOSE"), isNull(), eq(closedAt));
    }

    @Test void closedSessionCannotRefreshQr() {
        session.setStatus("CLOSED");
        when(sessionRepo.findByIdForUpdate(sessionId)).thenReturn(Optional.of(session));
        assertThrows(IllegalArgumentException.class, () -> service.refreshQr(sessionId));
        verifyNoInteractions(qrTokenUtil);
    }

    @Test void reopeningClosedSessionGrantsThirtyMinutesWithoutDeletingAttendance() {
        schedule.setDate(schedule.getDate().minusDays(1));
        session.setStatus("CLOSED");
        when(policy.attendanceAllowed(schedule, session)).thenReturn(true);
        when(sessionRepo.findByIdForUpdate(sessionId)).thenReturn(Optional.of(session));
        when(scheduleRepo.findByIdForUpdate(scheduleId)).thenReturn(Optional.of(schedule));
        when(qrTokenUtil.generate(sessionId)).thenReturn("new-qr");
        stubSummary();
        Instant before = Instant.now();
        var result = service.reopen(sessionId);
        assertEquals("OPEN", result.get("status"));
        assertTrue(!session.getAutoCloseAt().isBefore(before.plusSeconds(1800)));
        assertTrue(session.getAutoCloseAt().isBefore(Instant.now().plusSeconds(1801)));
        verify(recordRepo, never()).deleteAll();
        assertEquals("new-qr", result.get("qrToken"));
        assertEquals(1, session.getReopenCount());
        assertNotNull(session.getReopenedAt());
        verify(audit).record(eq(session), eq("REOPEN"), isNull(), eq(session.getReopenedAt()));
    }

    @Test void automaticallyOpeningNeverReopensAnExistingClosedSession() {
        when(scheduleRepo.findByIdForUpdate(scheduleId)).thenReturn(Optional.of(schedule));
        when(policy.canAutoOpen(eq(schedule), any())).thenReturn(true);
        session.setStatus("CLOSED");
        when(sessionRepo.findByScheduleIdOrderByStartedAtDesc(scheduleId)).thenReturn(List.of(session));
        service.autoOpen(scheduleId);
        verify(sessionRepo, never()).save(any());
    }

    @Test void overdueSessionIsClosedAndCannotBeRefreshed() {
        session.setAutoCloseAt(Instant.now().minusSeconds(1));
        when(sessionRepo.findByIdForUpdate(sessionId)).thenReturn(Optional.of(session));
        when(scheduleRepo.findById(scheduleId)).thenReturn(Optional.of(schedule));
        assertThrows(IllegalArgumentException.class, () -> service.refreshQr(sessionId));
        service.closeIfOverdue(sessionId);
        assertEquals("CLOSED", session.getStatus());
        verify(events).afterCommit(eq(sessionId), anyMap());
        verify(audit).record(eq(session), eq("AUTO_CLOSE"), isNull(), eq(session.getClosedAt()));
    }

    @Test void pollingClosesLegacySessionAtLessonEndOnlyOnceAndInvalidatesQr() {
        schedule.setDate(schedule.getDate().minusDays(1));
        schedule.setStartTime(java.time.LocalTime.of(12, 30));
        schedule.setEndTime(java.time.LocalTime.of(14, 55));
        session.setQrExpiresAt(Instant.now().plusSeconds(60));
        when(sessionRepo.findByIdForUpdate(sessionId)).thenReturn(Optional.of(session));
        when(scheduleRepo.findById(scheduleId)).thenReturn(Optional.of(schedule));
        service.closeIfOverdue(sessionId);
        service.closeIfOverdue(sessionId);
        assertEquals(AttendancePolicyService.end(schedule), session.getAutoCloseAt());
        assertEquals("CLOSED", session.getStatus());
        assertNull(session.getQrTokenHash());
        assertNull(session.getQrExpiresAt());
        verify(recordRepo).saveAll(anyList());
        verify(events).afterCommit(eq(sessionId), anyMap());
        verify(audit).record(eq(session), eq("AUTO_CLOSE"), isNull(), eq(session.getClosedAt()));
    }

    @Test void autoOpenRecordsSystemEventWithItsActualOpeningTime() {
        schedule.setStartTime(java.time.LocalTime.of(7, 0));
        schedule.setEndTime(java.time.LocalTime.of(23, 59));
        when(scheduleRepo.findByIdForUpdate(scheduleId)).thenReturn(Optional.of(schedule));
        when(policy.canAutoOpen(eq(schedule), any())).thenReturn(true);
        when(university.canAutoOpen(classId)).thenReturn(true);
        service.autoOpen(scheduleId);
        var saved = org.mockito.ArgumentCaptor.forClass(AttendanceSession.class);
        verify(sessionRepo).save(saved.capture());
        assertEquals(AttendancePolicyService.end(schedule), saved.getValue().getAutoCloseAt());
        verify(audit).record(eq(saved.getValue()), eq("AUTO_OPEN"), isNull(), eq(saved.getValue().getStartedAt()));
        verifyNoInteractions(access);
    }

    @Test void eachReopenAndCloseGetsOneEventButQrRefreshDoesNot() {
        session.setStatus("CLOSED");
        when(sessionRepo.findByIdForUpdate(sessionId)).thenReturn(Optional.of(session));
        when(scheduleRepo.findByIdForUpdate(scheduleId)).thenReturn(Optional.of(schedule));
        var actor = User.builder().id(UUID.randomUUID()).role("TEACHER").build();
        when(access.currentUser()).thenReturn(actor);
        stubSummary();
        var reopenNumbers = new ArrayList<Integer>();
        doAnswer(call -> { reopenNumbers.add(((AttendanceSession) call.getArgument(0)).getReopenCount()); return null; })
                .when(audit).record(eq(session), eq("REOPEN"), eq(actor), any(Instant.class));
        service.reopen(sessionId);
        service.refreshQr(sessionId);
        service.close(sessionId);
        service.close(sessionId);
        service.reopen(sessionId);
        service.close(sessionId);
        assertEquals(List.of(1, 2), reopenNumbers);
        verify(audit, times(2)).record(eq(session), eq("REOPEN"), eq(actor), any(Instant.class));
        verify(audit, times(2)).record(eq(session), eq("CLOSE"), eq(actor), any(Instant.class));
        verifyNoMoreInteractions(audit);
    }

    @Test void detailReturnsEnrichedSavedRoster() {
        when(sessionRepo.findById(sessionId)).thenReturn(Optional.of(session));
        var roster = List.<Map<String, Object>>of(Map.of("mssv", "SV001", "name", "Sinh viên mẫu", "status", "PRESENT"));
        when(reports.getRecords(sessionId)).thenReturn(roster);
        stubSummary();
        assertEquals(roster, service.getSession(sessionId).get("records"));
    }
}
