package com.aface.attendance.service;

import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AttendanceSessionAuditServiceTest {
    @Mock JdbcTemplate jdbc;
    @Mock AttendanceSessionRepository sessions;
    @Mock TeacherRepository teachers;
    @InjectMocks AttendanceSessionAuditService service;

    @Test void storesActorNameAndReopenDeadlineAsSnapshotsAfterFlushingSession() {
        var actor = User.builder().id(UUID.randomUUID()).username("teacher-login").build();
        when(teachers.findByUserId(actor.getId())).thenReturn(Optional.of(Teacher.builder().name("Teacher Display Name").build()));
        Instant now = Instant.parse("2026-12-19T05:00:00Z");
        var session = AttendanceSession.builder().id(UUID.randomUUID()).autoCloseAt(now.plusSeconds(1800)).reopenCount(2).build();
        service.record(session, "REOPEN", actor, now);
        var ordered = inOrder(sessions, jdbc);
        ordered.verify(sessions).flush();
        ordered.verify(jdbc).update(anyString(), any(UUID.class), eq(session.getId()), eq("REOPEN"), eq(Timestamp.from(now)),
                eq(actor.getId()), eq("Teacher Display Name"), eq(Timestamp.from(now.plusSeconds(1800))), eq(2));
    }

    @Test void automaticEventsHaveNoInventedHumanActor() {
        var session = AttendanceSession.builder().id(UUID.randomUUID()).reopenCount(0).build();
        Instant now = Instant.now();
        service.record(session, "AUTO_CLOSE", null, now);
        verifyNoInteractions(teachers);
        verify(jdbc).update(anyString(), any(UUID.class), eq(session.getId()), eq("AUTO_CLOSE"), eq(Timestamp.from(now)),
                isNull(), isNull(), isNull(), eq(0));
    }
}
