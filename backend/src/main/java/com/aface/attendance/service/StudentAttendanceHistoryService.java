package com.aface.attendance.service;

import com.aface.attendance.entity.User;
import com.aface.attendance.repository.StudentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.LocalDate;
import java.util.*;

@Service
@RequiredArgsConstructor
public class StudentAttendanceHistoryService {
    private final NamedParameterJdbcTemplate jdbc;
    private final StudentRepository students;

    private static final Set<String> STATUSES = Set.of(
            "PRESENT", "LATE", "ABSENT", "RETRY", "PENDING_REVIEW", "REVIEW_REJECTED", "REVIEW_APPROVED");

    // Start from stored evidence, not the current roster: withdrawing from a class must not erase history.
    static final String HISTORY = """
            WITH history AS (
                SELECT a.id AS "sessionId", a.schedule_id AS "scheduleId", a.course_class_id AS "courseClassId",
                       c.code AS "classCode", co.code AS "courseCode", co.name AS "courseName",
                       sc.date, sc.start_tiet AS "startTiet", sc.end_tiet AS "endTiet",
                       sc.start_time AS "startTime", sc.end_time AS "endTime", rm.name AS "roomName",
                       CASE WHEN sc.teacher_frozen THEN sc.lesson_teacher_name ELSE t.name END AS "teacherName",
                       a.status AS "sessionStatus", r.id AS "recordId",
                       CASE
                           WHEN v.status = 'PENDING' AND coalesce(r.status, '') NOT IN ('PRESENT', 'LATE')
                                AND (NOT coalesce(r.manual_override, false) OR r.manual_updated_at IS NULL
                                     OR r.manual_updated_at <= v.created_at) THEN 'PENDING_REVIEW'
                           WHEN r.status IS NOT NULL THEN r.status
                           WHEN v.status = 'REJECTED' THEN 'REVIEW_REJECTED'
                           WHEN v.status = 'APPROVED' THEN 'REVIEW_APPROVED'
                           ELSE 'PENDING_REVIEW'
                       END AS status,
                       r.checked_in_at AS "checkedInAt", r.created_at AS "recordedAt",
                       coalesce(r.manual_override, false) AS "manualOverride", r.manual_reason AS "manualReason",
                       r.manual_updated_at AS "manualUpdatedAt", v.status AS "reviewStatus",
                       v.reason AS "reviewReason", v.decision_reason AS "reviewDecisionReason",
                       v.created_at AS "reviewCreatedAt"
                FROM (
                    SELECT session_id FROM attendance_records WHERE student_id = :studentId
                    UNION
                    SELECT session_id FROM attendance_video_reviews WHERE student_id = :studentId
                ) owned
                JOIN attendance_sessions a ON a.id = owned.session_id
                JOIN schedules sc ON sc.id = a.schedule_id
                JOIN course_classes c ON c.id = a.course_class_id
                JOIN courses co ON co.id = c.course_id
                LEFT JOIN rooms rm ON rm.id = sc.room_id
                LEFT JOIN teachers t ON t.id = c.teacher_id
                LEFT JOIN attendance_records r ON r.session_id = a.id AND r.student_id = :studentId
                LEFT JOIN attendance_video_reviews v ON v.session_id = a.id AND v.student_id = :studentId
            )
            """;

    @Transactional(readOnly = true)
    public Map<String, Object> list(UUID courseClassId, String status, LocalDate from, LocalDate to, int page, int size) {
        UUID studentId = currentStudentId();
        String normalizedStatus = status == null || status.isBlank() ? null : status.trim();
        if (normalizedStatus != null && !STATUSES.contains(normalizedStatus))
            throw new IllegalArgumentException("Trạng thái lịch sử điểm danh không hợp lệ");
        if (from != null && to != null && from.isAfter(to))
            throw new IllegalArgumentException("Ngày bắt đầu phải trước hoặc bằng ngày kết thúc");
        if (page < 0 || size < 1) throw new IllegalArgumentException("Thông tin phân trang không hợp lệ");
        int pageSize = Math.min(size, 100);
        Map<String, Object> parameters = new HashMap<>();
        parameters.put("studentId", studentId);
        StringBuilder where = new StringBuilder(" WHERE 1 = 1");
        if (courseClassId != null) {
            where.append(" AND \"courseClassId\" = :courseClassId");
            parameters.put("courseClassId", courseClassId);
        }
        if (normalizedStatus != null) {
            where.append(" AND status = :status");
            parameters.put("status", normalizedStatus);
        }
        if (from != null) {
            where.append(" AND date >= :from");
            parameters.put("from", java.sql.Date.valueOf(from));
        }
        if (to != null) {
            where.append(" AND date <= :to");
            parameters.put("to", java.sql.Date.valueOf(to));
        }
        Long count = jdbc.queryForObject(HISTORY + "SELECT count(*) FROM history" + where, parameters, Long.class);
        long total = count == null ? 0 : count;
        parameters.put("limit", pageSize);
        parameters.put("offset", (long) page * pageSize);
        var items = normalize(jdbc.queryForList(HISTORY + "SELECT * FROM history" + where
                + " ORDER BY date DESC, \"startTiet\" DESC NULLS LAST, \"sessionId\" DESC LIMIT :limit OFFSET :offset", parameters));
        var classes = jdbc.queryForList(HISTORY + """
                SELECT DISTINCT "courseClassId" AS id, "classCode" AS code, "courseName"
                FROM history ORDER BY code, id
                """, Map.of("studentId", studentId));
        return Map.of("items", items, "total", total, "page", page, "size", pageSize,
                "totalPages", (total + pageSize - 1) / pageSize, "classes", classes);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> detail(UUID sessionId) {
        UUID studentId = currentStudentId();
        Map<String, Object> parameters = Map.of("studentId", studentId, "sessionId", sessionId);
        var rows = normalize(jdbc.queryForList(HISTORY + "SELECT * FROM history WHERE \"sessionId\" = :sessionId", parameters));
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy lịch sử điểm danh của bạn trong buổi học này");
        var adjustments = normalize(jdbc.queryForList("""
                SELECT d.id, d.previous_status AS "previousStatus", d.new_status AS "newStatus",
                       d.reason, d.created_at AS "createdAt",
                       coalesce(t.name, s.name,
                           CASE WHEN u.role = 'ADMIN' THEN 'Quản trị viên'
                                WHEN u.role = 'TEACHER' THEN 'Giảng viên'
                                WHEN u.role = 'STUDENT' THEN 'Sinh viên'
                                ELSE 'Hệ thống / tài khoản đã xóa' END) AS "actorName"
                FROM attendance_adjustments d
                JOIN attendance_records r ON r.id = d.record_id
                LEFT JOIN users u ON u.id = d.actor_id
                LEFT JOIN teachers t ON t.user_id = u.id
                LEFT JOIN students s ON s.user_id = u.id
                WHERE r.student_id = :studentId AND r.session_id = :sessionId
                ORDER BY d.created_at DESC, d.id DESC
                """, parameters));
        return Map.of("item", rows.getFirst(), "adjustments", adjustments);
    }

    private UUID currentStudentId() {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated() || !(authentication.getPrincipal() instanceof User user))
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập lại");
        if (!"STUDENT".equals(user.getRole())) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ sinh viên được xem lịch sử cá nhân");
        return students.findByUserId(user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản chưa được liên kết với hồ sơ sinh viên")).getId();
    }

    // Return ISO school dates/times and actual instants consistently, regardless of the JDBC driver's wrappers.
    private static List<Map<String, Object>> normalize(List<Map<String, Object>> rows) {
        return rows.stream().map(row -> {
            Map<String, Object> normalized = new LinkedHashMap<>();
            row.forEach((key, value) -> normalized.put(key,
                    value instanceof Timestamp stamp ? stamp.toInstant()
                            : value instanceof java.sql.Date date ? date.toLocalDate().toString()
                            : value instanceof java.sql.Time time ? time.toLocalTime().toString() : value));
            return normalized;
        }).toList();
    }
}
