package com.aface.attendance.service;

import com.aface.attendance.entity.User;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class FaceScanTicketServiceTest {
    final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    final FaceScanTicketService service = new FaceScanTicketService(jdbc);
    final UUID userId = UUID.randomUUID(), scheduleId = UUID.randomUUID(), sessionId = UUID.randomUUID();
    @BeforeEach void authenticate() {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(User.builder().id(userId).build(), null, List.of()));
    }
    @AfterEach void clear() { SecurityContextHolder.clearContext(); }

    @Test void issueBindsTicketToUserScheduleAndAttendanceSession() {
        var result = service.issue(scheduleId, sessionId);
        verify(jdbc).update(startsWith("INSERT INTO face_scan_sessions"), eq(result.get("scanTicket")), eq(userId), eq(scheduleId), eq(sessionId), any(), any());
        verify(jdbc).update(startsWith("UPDATE face_scan_sessions SET consumed_at"), any(), eq(userId));
        assertNotNull(result.get("expiresAt"));
    }

    @Test void consumeAllowsOnlyOneSuccessfulUse() {
        UUID ticket = UUID.randomUUID();
        when(jdbc.query(startsWith("UPDATE face_scan_sessions"), org.mockito.ArgumentMatchers.<RowMapper<UUID>>any(), any(), eq(ticket), eq(userId), eq(scheduleId), any()))
                .thenReturn(List.of(sessionId), List.of());
        assertEquals(sessionId, service.consume(ticket, scheduleId));
        assertThrows(IllegalArgumentException.class, () -> service.consume(ticket, scheduleId));
    }

    @Test void anonymousCannotCreateOrConsumeTickets() {
        SecurityContextHolder.clearContext();
        assertThrows(IllegalArgumentException.class, () -> service.issue(scheduleId, sessionId));
        assertThrows(IllegalArgumentException.class, () -> service.consume(UUID.randomUUID(), scheduleId));
        verifyNoInteractions(jdbc);
    }

    @Test void throttlesIssuanceAcrossSchedulesBeforeCreatingOrRevokingTickets() {
        when(jdbc.queryForObject(startsWith("SELECT COUNT(*)"), eq(Long.class), eq(userId), any())).thenReturn(6L);
        var error = assertThrows(ResponseStatusException.class, () -> service.issue(UUID.randomUUID(), sessionId));
        assertEquals(429, error.getStatusCode().value());
        verify(jdbc).queryForObject(contains("FOR UPDATE"), eq(UUID.class), eq(userId));
        verify(jdbc, never()).update(anyString(), any(Object[].class));
    }

    @Test void invalidIdentifiersCannotCreateTickets() {
        assertThrows(IllegalArgumentException.class, () -> service.issue(null, sessionId));
        assertThrows(IllegalArgumentException.class, () -> service.issue(scheduleId, null));
        verifyNoInteractions(jdbc);
    }
}
