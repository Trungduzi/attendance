package com.aface.attendance.service;

import com.aface.attendance.entity.*;
import com.aface.attendance.repository.AttendanceSettingsRepository;
import com.aface.attendance.repository.AttendanceSessionRepository;
import org.junit.jupiter.api.Test;
import java.time.*;
import java.util.Optional;
import java.util.List;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AttendancePolicyServiceTest {
    private final AttendanceSettingsRepository repository = mock(AttendanceSettingsRepository.class);
    private final AttendanceSessionRepository sessions = mock(AttendanceSessionRepository.class);
    private final AttendancePolicyService policy = new AttendancePolicyService(repository, sessions);
    private final AttendanceSettings settings = new AttendanceSettings();
    private final LocalDate today = LocalDate.now(AttendancePolicyService.ZONE);
    private final Schedule schedule = Schedule.builder().id(UUID.randomUUID()).date(today).startTime(LocalTime.of(7, 0)).endTime(LocalTime.of(9, 25)).build();
    private Instant at(int hour, int minute) { return today.atTime(hour, minute).atZone(AttendancePolicyService.ZONE).toInstant(); }

    @Test void automaticWindowStartsThirtyMinutesEarlyAndEndsExactlyOnTime() {
        assertFalse(AttendancePolicyService.autoWindow(schedule, at(6, 29)));
        assertTrue(AttendancePolicyService.autoWindow(schedule, at(6, 30)));
        assertTrue(AttendancePolicyService.autoWindow(schedule, at(9, 25).minusNanos(1)));
        assertFalse(AttendancePolicyService.autoWindow(schedule, at(9, 25)));
    }

    @Test void periodsSevenThroughNineRejectOpeningAndAttendanceFrom1455EvenBeforeNextPoll() {
        schedule.setStartTiet(7); schedule.setEndTiet(9);
        schedule.setStartTime(LocalTime.of(12, 30)); schedule.setEndTime(LocalTime.of(14, 55));
        settings.setManualOpenEnabled(true); settings.setMinutesAfterStart(1440);
        var legacy = AttendanceSession.builder().status("OPEN").autoCloseAt(at(15, 25)).build();
        var end = at(14, 55);
        assertEquals(end, AttendancePolicyService.closeDeadline(schedule, legacy));
        assertTrue(AttendancePolicyService.manualAllowed(schedule, settings, end.minusSeconds(1)));
        assertTrue(policy.attendanceAllowed(schedule, legacy, end.minusSeconds(1)));
        for (var now : List.of(end, at(14, 56), at(15, 24))) {
            assertFalse(policy.canAutoOpen(schedule, now));
            assertFalse(AttendancePolicyService.manualAllowed(schedule, settings, now));
            assertFalse(policy.attendanceAllowed(schedule, legacy, now));
        }
    }

    @Test void reopeningBeforeTheBellIsCappedButExplicitReopeningAfterwardsKeepsItsOwnLimit() {
        settings.setReopenEnabled(true);
        when(repository.findById(1)).thenReturn(Optional.of(settings));
        var session = AttendanceSession.builder().status("OPEN").reopenCount(1)
                .reopenedAt(at(9, 20)).autoCloseAt(at(9, 50)).build();
        assertEquals(at(9, 25), AttendancePolicyService.closeDeadline(schedule, session));
        assertFalse(policy.attendanceAllowed(schedule, session, at(9, 25)));
        session.setReopenedAt(at(9, 30));
        assertEquals(at(9, 50), AttendancePolicyService.closeDeadline(schedule, session));
        assertTrue(policy.attendanceAllowed(schedule, session, at(9, 30)));
        assertFalse(policy.attendanceAllowed(schedule, session, at(9, 50)));
    }

    @Test void manualOpeningObeysBothAdminLimitsAndSwitch() {
        settings.setManualOpenEnabled(true); settings.setMinutesBeforeStart(60); settings.setMinutesAfterStart(15);
        assertFalse(AttendancePolicyService.manualAllowed(schedule, settings, at(5, 59)));
        assertTrue(AttendancePolicyService.manualAllowed(schedule, settings, at(6, 0)));
        assertTrue(AttendancePolicyService.manualAllowed(schedule, settings, at(7, 15)));
        assertFalse(AttendancePolicyService.manualAllowed(schedule, settings, at(7, 16)));
        settings.setManualOpenEnabled(false);
        assertFalse(AttendancePolicyService.manualAllowed(schedule, settings, at(6, 30)));
    }

    @Test void reopeningChecksSwitchDeadlineAndMaximum() {
        schedule.setDate(today.minusDays(2));
        settings.setReopenEnabled(true); settings.setReopenWithinDays(2); settings.setMaxReopens(2);
        when(repository.findById(1)).thenReturn(Optional.of(settings));
        var session = AttendanceSession.builder().status("CLOSED").reopenCount(1).build();
        assertSame(settings, policy.requireReopen(schedule, session));
        session.setReopenCount(2);
        assertThrows(IllegalArgumentException.class, () -> policy.requireReopen(schedule, session));
        session.setReopenCount(1); settings.setReopenWithinDays(1);
        assertThrows(IllegalArgumentException.class, () -> policy.requireReopen(schedule, session));
        settings.setReopenWithinDays(2); settings.setReopenEnabled(false);
        assertThrows(IllegalArgumentException.class, () -> policy.requireReopen(schedule, session));
    }

    @Test void studentCannotUseAnEarlyOrExpiredOpenSession() {
        var now = LocalTime.now(AttendancePolicyService.ZONE);
        if (now.isAfter(LocalTime.of(22, 0))) return;
        schedule.setStartTime(now.plusMinutes(90)); schedule.setEndTime(now.plusMinutes(120));
        settings.setManualOpenEnabled(false);
        when(repository.findById(1)).thenReturn(Optional.of(settings));
        var session = AttendanceSession.builder().status("OPEN").autoCloseAt(Instant.now().plusSeconds(300)).build();
        assertFalse(policy.attendanceAllowed(schedule, session));
        settings.setManualOpenEnabled(true); settings.setMinutesBeforeStart(120);
        assertTrue(policy.attendanceAllowed(schedule, session));
        session.setAutoCloseAt(Instant.now().minusSeconds(1));
        assertFalse(policy.attendanceAllowed(schedule, session));
    }

    @Test void reopeningLimitCountsAllSessionsOfTheSameLesson() {
        schedule.setDate(today.minusDays(1));
        settings.setReopenEnabled(true); settings.setReopenWithinDays(1); settings.setMaxReopens(2);
        when(repository.findById(1)).thenReturn(Optional.of(settings));
        var current = AttendanceSession.builder().status("CLOSED").reopenCount(1).build();
        var older = AttendanceSession.builder().status("CLOSED").reopenCount(1).build();
        when(sessions.findByScheduleId(schedule.getId())).thenReturn(List.of(current, older));
        assertThrows(IllegalArgumentException.class, () -> policy.requireReopen(schedule, current));
    }
}
