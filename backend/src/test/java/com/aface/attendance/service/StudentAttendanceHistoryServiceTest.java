package com.aface.attendance.service;

import com.aface.attendance.entity.Student;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.StudentRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class StudentAttendanceHistoryServiceTest {
    private final NamedParameterJdbcTemplate jdbc = mock(NamedParameterJdbcTemplate.class);
    private final StudentRepository students = mock(StudentRepository.class);
    private final StudentAttendanceHistoryService service = new StudentAttendanceHistoryService(jdbc, students);
    private final UUID userId = UUID.randomUUID(), studentId = UUID.randomUUID(), sessionId = UUID.randomUUID();

    @AfterEach void clearAuthentication() { SecurityContextHolder.clearContext(); }

    private void authenticate(String role) {
        User user = User.builder().id(userId).username("SV001").role(role).build();
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(user, null, List.of()));
    }

    private void student() {
        authenticate("STUDENT");
        when(students.findByUserId(userId)).thenReturn(Optional.of(Student.builder().id(studentId).build()));
    }

    @Test void rejectsAnonymousAccessBeforeQueryingHistory() {
        var error = assertThrows(ResponseStatusException.class, () -> service.list(null, null, null, null, 0, 20));
        assertEquals(401, error.getStatusCode().value());
        verifyNoInteractions(students, jdbc);
    }

    @Test void otherRolesCannotUseThePersonalHistoryService() {
        authenticate("TEACHER");
        var error = assertThrows(ResponseStatusException.class, () -> service.detail(sessionId));
        assertEquals(403, error.getStatusCode().value());
        verifyNoInteractions(students, jdbc);
    }

    @Test void missingUserLinkDoesNotFallBackToAnotherStudentsCode() {
        authenticate("STUDENT");
        when(students.findByUserId(userId)).thenReturn(Optional.empty());
        var error = assertThrows(ResponseStatusException.class, () -> service.list(null, null, null, null, 0, 20));
        assertEquals(403, error.getStatusCode().value());
        verify(students, never()).findByMssv(anyString());
        verifyNoInteractions(jdbc);
    }

    @Test void invalidFiltersAndPaginationAreRejectedWithoutDatabaseReads() {
        student();
        LocalDate date = LocalDate.of(2026, 12, 19);
        assertThrows(IllegalArgumentException.class, () -> service.list(null, "OPEN", null, null, 0, 20));
        assertThrows(IllegalArgumentException.class, () -> service.list(null, null, date, date.minusDays(1), 0, 20));
        assertThrows(IllegalArgumentException.class, () -> service.list(null, null, null, null, -1, 20));
        assertThrows(IllegalArgumentException.class, () -> service.list(null, null, null, null, 0, 0));
        verifyNoInteractions(jdbc);
    }

    @Test void allListQueriesStayScopedAndPaginationIsBounded() {
        student();
        UUID classId = UUID.randomUUID();
        LocalDate from = LocalDate.of(2026, 12, 1), to = from.plusDays(18);
        when(jdbc.queryForObject(anyString(), anyMap(), eq(Long.class))).thenAnswer(invocation -> {
            String sql = invocation.getArgument(0);
            Map<String, Object> parameters = invocation.getArgument(1);
            assertEquals(studentId, parameters.get("studentId"));
            assertEquals(classId, parameters.get("courseClassId"));
            assertEquals("PENDING_REVIEW", parameters.get("status"));
            assertEquals(java.sql.Date.valueOf(from), parameters.get("from"));
            assertEquals(java.sql.Date.valueOf(to), parameters.get("to"));
            assertTrue(sql.contains("date >= :from"));
            assertTrue(sql.contains("date <= :to"));
            return 203L;
        });
        when(jdbc.queryForList(anyString(), anyMap())).thenAnswer(invocation -> {
            String sql = invocation.getArgument(0);
            Map<String, Object> parameters = invocation.getArgument(1);
            assertEquals(studentId, parameters.get("studentId"));
            // A current enrollment is deliberately not required to see an actual past result.
            assertFalse(sql.contains("JOIN enrollments"));
            assertFalse(sql.contains("image_data"));
            assertFalse(sql.contains("qr_token"));
            if (sql.contains("LIMIT :limit")) {
                assertEquals(100, parameters.get("limit"));
                assertEquals(200L, parameters.get("offset"));
            } else {
                assertEquals(Map.of("studentId", studentId), parameters);
            }
            return List.of();
        });
        var result = service.list(classId, "PENDING_REVIEW", from, to, 2, 500);
        assertEquals(203L, result.get("total"));
        assertEquals(3L, result.get("totalPages"));
        assertEquals(100, result.get("size"));
        verify(jdbc, times(2)).queryForList(anyString(), anyMap());
    }

    @Test void unknownOrOtherStudentsSessionDoesNotExposeAdjustments() {
        student();
        when(jdbc.queryForList(anyString(), anyMap())).thenAnswer(invocation -> {
            String sql = invocation.getArgument(0);
            Map<String, Object> parameters = invocation.getArgument(1);
            assertEquals(studentId, parameters.get("studentId"));
            assertEquals(sessionId, parameters.get("sessionId"));
            assertTrue(sql.contains("WHERE \"sessionId\" = :sessionId"));
            return List.of();
        });
        var error = assertThrows(ResponseStatusException.class, () -> service.detail(sessionId));
        assertEquals(404, error.getStatusCode().value());
        verify(jdbc, times(1)).queryForList(anyString(), anyMap());
    }

    @Test void detailsPreserveMissingCheckInTimeAndReadOnlyTheStudentsAdjustments() {
        student();
        Instant recordedAt = Instant.parse("2026-12-19T07:55:00Z");
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("sessionId", sessionId);
        row.put("status", "ABSENT");
        row.put("date", java.sql.Date.valueOf("2026-12-19"));
        row.put("startTime", java.sql.Time.valueOf("12:30:00"));
        row.put("recordedAt", Timestamp.from(recordedAt));
        row.put("checkedInAt", null);
        when(jdbc.queryForList(anyString(), anyMap())).thenAnswer(invocation -> {
            String sql = invocation.getArgument(0);
            Map<String, Object> parameters = invocation.getArgument(1);
            assertEquals(Map.of("studentId", studentId, "sessionId", sessionId), parameters);
            if (sql.contains("FROM attendance_adjustments")) {
                assertTrue(sql.contains("r.student_id = :studentId AND r.session_id = :sessionId"));
                return List.of(Map.of("previousStatus", "PENDING", "newStatus", "ABSENT", "reason", "Checked in class"));
            }
            return List.of(row);
        });
        var result = service.detail(sessionId);
        Map<?, ?> item = (Map<?, ?>) result.get("item");
        assertEquals("2026-12-19", item.get("date"));
        assertEquals("12:30", item.get("startTime"));
        assertEquals(recordedAt, item.get("recordedAt"));
        assertNull(item.get("checkedInAt"));
        assertEquals(1, ((List<?>) result.get("adjustments")).size());
    }
}
