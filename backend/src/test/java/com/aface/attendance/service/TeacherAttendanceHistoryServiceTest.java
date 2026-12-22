package com.aface.attendance.service;

import com.aface.attendance.entity.AttendanceSession;
import com.aface.attendance.repository.AttendanceSessionRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TeacherAttendanceHistoryServiceTest {
    @Mock NamedParameterJdbcTemplate jdbc;
    @Mock TeacherAccessService access;
    @Mock AttendanceSessionRepository sessions;
    @InjectMocks TeacherAttendanceHistoryService service;
    final UUID ownClass = UUID.randomUUID();

    @Test void teacherWithoutClassesGetsEmptyHistoryWithoutQueryingOtherClasses() {
        when(access.classIds()).thenReturn(Set.of());
        var result = service.list(null, null, null, null, 0, 20);
        assertEquals(List.of(), result.get("items"));
        assertEquals(0L, result.get("total"));
        verifyNoInteractions(jdbc);
    }

    @Test void cannotFilterByAnotherTeachersClass() {
        when(access.classIds()).thenReturn(Set.of(ownClass));
        var exception = assertThrows(ResponseStatusException.class, () -> service.list(UUID.randomUUID(), null, null, null, 0, 20));
        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
        verifyNoInteractions(jdbc);
    }

    @Test void cannotReadAnotherTeachersTimeline() {
        UUID sessionId = UUID.randomUUID();
        when(sessions.findById(sessionId)).thenReturn(Optional.of(AttendanceSession.builder().id(sessionId).courseClassId(ownClass).build()));
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(access).requireClass(ownClass);
        assertThrows(ResponseStatusException.class, () -> service.events(sessionId));
        verifyNoInteractions(jdbc);
    }

    @Test void rejectsInvalidFiltersBeforeDatabaseQueries() {
        assertThrows(IllegalArgumentException.class, () -> service.list(null, "UNKNOWN", null, null, 0, 20));
        assertThrows(IllegalArgumentException.class, () -> service.list(null, null, null, null, -1, 20));
        assertThrows(IllegalArgumentException.class, () -> service.list(null, null, null, null, 0, 0));
        assertThrows(IllegalArgumentException.class, () -> service.list(null, null, LocalDate.of(2026, 12, 20), LocalDate.of(2026, 12, 19), 0, 20));
        verifyNoInteractions(jdbc);
    }

    @Test void paginationIsBoundedAndEveryQueryIsScopedToAssignedClasses() {
        when(access.classIds()).thenReturn(Set.of(ownClass));
        when(jdbc.queryForObject(anyString(), any(MapSqlParameterSource.class), eq(Long.class))).thenReturn(201L);
        var result = service.list(ownClass, "closed", LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31), 1, 500);
        assertEquals(100, result.get("size"));
        assertEquals(3L, result.get("totalPages"));
        verify(jdbc).queryForObject(contains("s.course_class_id IN (:classIds)"), argThat((MapSqlParameterSource p) ->
                p.getValue("classIds").equals(Set.of(ownClass)) && p.getValue("status").equals("CLOSED")
                        && p.getValue("fromDate").equals(java.sql.Date.valueOf("2026-12-01"))), eq(Long.class));
        verify(jdbc).query(contains("LIMIT :limit OFFSET :offset"), argThat((MapSqlParameterSource p) ->
                p.getValue("limit").equals(100) && p.getValue("offset").equals(100L)), any(RowMapper.class));
    }

    @Test void marksLegacyHistoryWithoutInventingMissingEvents() {
        UUID sessionId = UUID.randomUUID();
        when(sessions.findById(sessionId)).thenReturn(Optional.of(AttendanceSession.builder().id(sessionId).courseClassId(ownClass).build()));
        List<Map<String, Object>> legacy = List.of(Map.of("type", "LEGACY_OPEN"), Map.of("type", "REOPEN"));
        when(jdbc.query(anyString(), any(MapSqlParameterSource.class), org.mockito.ArgumentMatchers.<RowMapper<Map<String, Object>>>any())).thenReturn(legacy);
        var result = service.events(sessionId);
        assertEquals(true, result.get("legacyHistory"));
        assertSame(legacy, result.get("events"));
        verify(access).requireClass(ownClass);
    }
}
