package com.aface.attendance.service;

import com.aface.attendance.entity.AttendanceAdjustment;
import com.aface.attendance.entity.AttendanceRecord;
import com.aface.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AttendanceAdjustmentService {
    private final AttendanceSessionRepository sessions;
    private final AttendanceRecordRepository records;
    private final EnrollmentRepository enrollments;
    private final AttendanceAdjustmentRepository adjustments;
    private final TeacherAccessService access;
    private final AttendanceEventPublisher events;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;

    @Transactional
    public void adjust(UUID sessionId, UUID studentId, String status, String reason) {
        if (status == null || !Set.of("PRESENT", "LATE", "ABSENT", "RETRY").contains(status)) throw new IllegalArgumentException("Trạng thái điểm danh không hợp lệ");
        String note = reason == null ? "" : reason.trim();
        if (note.isEmpty() || note.length() > 1000) throw new IllegalArgumentException("Vui lòng nhập lý do, tối đa 1000 ký tự");
        var session = sessions.findByIdForUpdate(sessionId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phiên điểm danh"));
        access.requireClass(session.getCourseClassId());
        var record = records.findBySessionIdAndStudentId(sessionId, studentId).orElse(null);
        if (record == null && (!"OPEN".equals(session.getStatus()) || session.isRosterFrozen() || !enrollments.existsByStudentIdAndCourseClassId(studentId, session.getCourseClassId())))
            throw new IllegalArgumentException("Sinh viên không thuộc danh sách lớp của buổi học");
        String previous = record == null ? ("OPEN".equals(session.getStatus()) ? "PENDING" : "ABSENT") : record.getStatus();
        if (record == null) record = AttendanceRecord.builder().id(UUID.randomUUID()).sessionId(sessionId).studentId(studentId).build();
        Instant now = Instant.now();
        UUID actor = access.currentUser().getId();
        record.setStatus(status);
        record.setManualOverride(true);
        record.setManualReason(note);
        record.setManualUpdatedAt(now);
        record.setManualUpdatedBy(actor);
        records.save(record);
        adjustments.save(AttendanceAdjustment.builder().id(UUID.randomUUID()).recordId(record.getId()).actorId(actor)
                .previousStatus(previous).newStatus(status).reason(note).createdAt(now).build());
        jdbc.update("UPDATE attendance_video_reviews SET status=?,decided_at=?,decided_by=?,decision_reason=? WHERE session_id=? AND student_id=? AND status='PENDING'",
                Set.of("PRESENT","LATE").contains(status)?"APPROVED":"REJECTED",java.sql.Timestamp.from(now),actor,note,sessionId,studentId);
        events.afterCommit(sessionId, Map.of("type", "attendance:updated", "sessionId", sessionId.toString()));
    }
}
