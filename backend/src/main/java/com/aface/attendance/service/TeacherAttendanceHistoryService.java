package com.aface.attendance.service;

import com.aface.attendance.repository.AttendanceSessionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.*;

@Service
@RequiredArgsConstructor
public class TeacherAttendanceHistoryService {
    private final NamedParameterJdbcTemplate jdbc;
    private final TeacherAccessService access;
    private final AttendanceSessionRepository sessions;

    @Transactional(readOnly = true)
    public Map<String, Object> list(UUID courseClassId, String status, LocalDate from, LocalDate to, int page, int size) {
        if (page < 0 || size < 1) throw new IllegalArgumentException("Trang và số dòng không hợp lệ");
        size = Math.min(size, 100);
        if (from != null && to != null && from.isAfter(to)) throw new IllegalArgumentException("Ngày bắt đầu phải trước hoặc bằng ngày kết thúc");
        status = status == null || status.isBlank() ? null : status.trim().toUpperCase(Locale.ROOT);
        if (status != null && !Set.of("OPEN", "CLOSED").contains(status)) throw new IllegalArgumentException("Trạng thái phiên không hợp lệ");
        var classIds = access.classIds();
        if (courseClassId != null && !classIds.contains(courseClassId))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không được phân công giảng dạy lớp học phần này");
        if (classIds.isEmpty()) return page(List.of(), 0L, page, size, List.of());

        var parameters = new MapSqlParameterSource("classIds", classIds);
        var classes = jdbc.query("""
                SELECT c.id, c.code, co.name AS course_name FROM course_classes c
                JOIN courses co ON co.id = c.course_id
                WHERE c.id IN (:classIds) AND EXISTS (SELECT 1 FROM attendance_sessions s WHERE s.course_class_id = c.id)
                ORDER BY c.code, c.id
                """, parameters, (rs, row) -> Map.<String, Object>of("id", rs.getObject("id", UUID.class),
                "code", rs.getString("code"), "courseName", rs.getString("course_name")));
        String where = " WHERE s.course_class_id IN (:classIds)";
        if (courseClassId != null) { where += " AND s.course_class_id = :courseClassId"; parameters.addValue("courseClassId", courseClassId); }
        if (status != null) { where += " AND s.status = :status"; parameters.addValue("status", status); }
        if (from != null) { where += " AND sc.date >= :fromDate"; parameters.addValue("fromDate", java.sql.Date.valueOf(from)); }
        if (to != null) { where += " AND sc.date <= :toDate"; parameters.addValue("toDate", java.sql.Date.valueOf(to)); }
        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM attendance_sessions s JOIN schedules sc ON sc.id = s.schedule_id" + where, parameters, Long.class);
        parameters.addValue("limit", size).addValue("offset", (long) page * size);
        var items = jdbc.query("""
                SELECT s.id, s.schedule_id, s.course_class_id, s.status, s.started_at, s.closed_at, s.auto_close_at, s.reopen_count,
                       c.code AS class_code, co.code AS course_code, co.name AS course_name,
                       sc.date, sc.start_tiet, sc.end_tiet, sc.start_time, sc.end_time, r.name AS room_name,
                       EXISTS (SELECT 1 FROM attendance_session_events e WHERE e.session_id = s.id AND e.type IN ('LEGACY_OPEN','LEGACY_CLOSE')) AS legacy_history
                FROM attendance_sessions s JOIN schedules sc ON sc.id = s.schedule_id
                JOIN course_classes c ON c.id = s.course_class_id JOIN courses co ON co.id = c.course_id
                LEFT JOIN rooms r ON r.id = sc.room_id
                """ + where + " ORDER BY sc.date DESC, s.started_at DESC, s.id DESC LIMIT :limit OFFSET :offset", parameters, (rs, row) -> sessionRow(rs));
        return page(items, total == null ? 0L : total, page, size, classes);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> events(UUID sessionId) {
        var session = sessions.findById(sessionId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy phiên điểm danh"));
        access.requireClass(session.getCourseClassId());
        var events = jdbc.query("""
                SELECT id, type, occurred_at, actor_name, auto_close_at, reopen_number
                FROM attendance_session_events WHERE session_id = :sessionId
                ORDER BY occurred_at, event_sequence
                """, new MapSqlParameterSource("sessionId", sessionId), (rs, row) -> {
            Map<String, Object> event = new LinkedHashMap<>();
            event.put("id", rs.getObject("id", UUID.class));
            event.put("type", rs.getString("type"));
            event.put("occurredAt", instant(rs, "occurred_at"));
            event.put("actorName", rs.getString("actor_name"));
            event.put("autoCloseAt", instant(rs, "auto_close_at"));
            event.put("reopenNumber", rs.getInt("reopen_number"));
            return event;
        });
        return Map.of("events", events, "legacyHistory", events.stream().anyMatch(e -> e.get("type").toString().startsWith("LEGACY_")));
    }

    private static Map<String, Object> page(List<?> items, long total, int page, int size, List<?> classes) {
        return Map.of("items", items, "total", total, "page", page, "size", size,
                "totalPages", (total + size - 1) / size, "classes", classes);
    }

    private static Map<String, Object> sessionRow(ResultSet rs) throws SQLException {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("id", rs.getObject("id", UUID.class));
        row.put("sessionId", rs.getObject("id", UUID.class));
        row.put("scheduleId", rs.getObject("schedule_id", UUID.class));
        row.put("courseClassId", rs.getObject("course_class_id", UUID.class));
        row.put("classCode", rs.getString("class_code"));
        row.put("courseCode", rs.getString("course_code"));
        row.put("courseName", rs.getString("course_name"));
        row.put("date", rs.getDate("date").toLocalDate());
        row.put("startTiet", rs.getObject("start_tiet"));
        row.put("endTiet", rs.getObject("end_tiet"));
        row.put("startTime", rs.getString("start_time"));
        row.put("endTime", rs.getString("end_time"));
        row.put("roomName", rs.getString("room_name"));
        row.put("status", rs.getString("status"));
        row.put("startedAt", instant(rs, "started_at"));
        row.put("closedAt", instant(rs, "closed_at"));
        row.put("autoCloseAt", instant(rs, "auto_close_at"));
        row.put("reopenCount", rs.getInt("reopen_count"));
        row.put("legacyHistory", rs.getBoolean("legacy_history"));
        return row;
    }

    private static java.time.Instant instant(ResultSet rs, String column) throws SQLException {
        var timestamp = rs.getTimestamp(column);
        return timestamp == null ? null : timestamp.toInstant();
    }
}
