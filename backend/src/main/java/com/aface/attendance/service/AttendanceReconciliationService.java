package com.aface.attendance.service;

import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;

/** Administrative transcription of a verified attendance sheet for a missed session. */
@Service @RequiredArgsConstructor
public class AttendanceReconciliationService {
    private final ScheduleRepository schedules;
    private final AttendanceSessionRepository sessions;
    private final AttendanceRecordRepository records;
    private final AttendanceAdjustmentRepository adjustments;
    private final StudentRepository students;
    private final EnrollmentRepository enrollments;
    private final TeacherAccessService access;
    private final AttendanceSessionAuditService audit;
    public record Entry(String mssv, String status) {}
    public record Input(String reason, List<Entry> entries) {}

    @Transactional
    public UUID reconcile(UUID classId, UUID scheduleId, Input input) {
        String reason = UniversityService.required(input.reason(), 1000, "Lý do lập biên bản");
        if (input.entries() == null || input.entries().isEmpty() || input.entries().size() > 2000) throw new IllegalArgumentException("Biên bản cần từ 1 đến 2.000 sinh viên");
        var schedule = schedules.findByIdForUpdate(scheduleId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch học"));
        if (!classId.equals(schedule.getCourseClassId())) throw new IllegalArgumentException("Buổi học không thuộc lớp này");
        var today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        if (!schedule.getDate().isBefore(today)) throw new IllegalArgumentException("Chỉ lập biên bản bổ sung cho buổi học trước hôm nay");
        if (!sessions.findByScheduleIdOrderByStartedAtDesc(scheduleId).isEmpty()) throw new IllegalArgumentException("Buổi học đã có phiên điểm danh. Hãy điều chỉnh kết quả trong phiên đó");
        var seen = new HashSet<UUID>();
        var verified = new ArrayList<AttendanceRecord>();
        UUID sessionId = UUID.randomUUID(), actor = access.currentUser().getId();
        var now = Instant.now();
        for (var entry : input.entries()) {
            if (entry == null || !Set.of("PRESENT","LATE","ABSENT").contains(Objects.toString(entry.status(),""))) throw new IllegalArgumentException("Trạng thái trong biên bản không hợp lệ");
            String code = UniversityService.required(entry.mssv(),20,"MSSV");
            var student = students.findByMssv(code).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sinh viên " + code));
            if (!seen.add(student.getId())) throw new IllegalArgumentException("MSSV bị lặp trong biên bản: " + code);
            if (!enrollments.existsById(new EnrollmentId(student.getId(),classId))) throw new IllegalArgumentException(code + " chưa từng đăng ký lớp này");
            verified.add(AttendanceRecord.builder().id(UUID.randomUUID()).sessionId(sessionId).studentId(student.getId()).status(entry.status())
                .manualOverride(true).manualReason(reason).manualUpdatedAt(now).manualUpdatedBy(actor).build());
        }
        var session = AttendanceSession.builder().id(sessionId).scheduleId(scheduleId).courseClassId(classId)
            .status("CLOSED").rosterFrozen(true).startedAt(now).closedAt(now).createdBy(actor).build();
        sessions.saveAndFlush(session);
        audit.record(session, "RECONCILED", access.currentUser(), now);
        records.saveAllAndFlush(verified);
        adjustments.saveAll(verified.stream().map(r -> AttendanceAdjustment.builder().id(UUID.randomUUID()).recordId(r.getId()).actorId(actor)
            .previousStatus("UNRECORDED").newStatus(r.getStatus()).reason("Biên bản bổ sung: " + reason).createdAt(now).build()).toList());
        return sessionId;
    }
}
