package com.aface.attendance.service;

import com.aface.attendance.entity.AttendanceRecord;
import com.aface.attendance.entity.AttendanceSession;
import com.aface.attendance.repository.*;
import com.aface.attendance.util.QrTokenUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AttendanceSessionService {
    private final AttendanceSessionRepository sessionRepo;
    private final AttendanceRecordRepository recordRepo;
    private final ScheduleRepository scheduleRepo;
    private final CourseClassRepository classRepo;
    private final CourseRepository courseRepo;
    private final RoomRepository roomRepo;
    private final EnrollmentRepository enrollmentRepo;
    private final QrTokenUtil qrTokenUtil;
    private final TeacherAccessService access;
    private final ReportService reports;
    private final AttendanceEventPublisher events;
    private final AttendancePolicyService policy;
    private final UniversityService university;
    private final AcademicTermRepository terms;
    private final AttendanceSessionAuditService audit;

    @Transactional
    public Map<String, Object> create(UUID scheduleId) {
        // Serialize repeated clicks, including requests from different tabs.
        var schedule = scheduleRepo.findByIdForUpdate(scheduleId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch học"));
        access.requireClass(schedule.getCourseClassId());
        university.requireCanOpen(schedule.getCourseClassId());
        var existing = sessionRepo.findByScheduleIdOrderByStartedAtDesc(scheduleId);
        if (!existing.isEmpty()) {
            var session = existing.stream().filter(s -> "OPEN".equals(s.getStatus())).findFirst().orElse(existing.getFirst());
            if ("OPEN".equals(session.getStatus())) {
                policy.requireAttendance(schedule, session);
            }
            return summary(session, true);
        }
        AttendanceDate.requireToday(schedule);
        policy.requireManualOpen(schedule);
        if (schedule.getEndTime() == null) throw new IllegalArgumentException("Chưa có giờ kết thúc ca học. Vui lòng liên hệ quản trị viên để đồng bộ khung giờ.");
        Instant deadline = schedule.getDate().atTime(schedule.getEndTime()).atZone(ZoneId.of("Asia/Ho_Chi_Minh")).toInstant().plusSeconds(1800);
        if (!deadline.isAfter(Instant.now())) deadline = Instant.now().plusSeconds(1800);
        var session = AttendanceSession.builder().id(UUID.randomUUID()).scheduleId(scheduleId)
                .courseClassId(schedule.getCourseClassId()).status("OPEN")
                .createdBy(access.currentUser().getId()).startedAt(Instant.now()).autoCloseAt(deadline).build();
        issueQr(session);
        sessionRepo.save(session);
        audit.record(session, "OPEN", access.currentUser(), session.getStartedAt());
        return summary(session, true);
    }

    @Transactional
    public Map<String, Object> refreshQr(UUID sessionId) {
        var session = lockedSession(sessionId);
        if (!"OPEN".equals(session.getStatus())) throw new IllegalArgumentException("Phiên đã kết thúc, không thể tạo mã mới");
        policy.requireAttendance(scheduleRepo.findById(session.getScheduleId()).orElseThrow(), session);
        issueQr(session);
        sessionRepo.save(session);
        return summary(session, true);
    }

    @Transactional
    public Map<String, Object> close(UUID sessionId) {
        var session = lockedSession(sessionId);
        closeLocked(session, false);
        return summary(session, false);
    }

    @Transactional
    public void autoOpen(UUID scheduleId) {
        var schedule = scheduleRepo.findByIdForUpdate(scheduleId).orElse(null);
        if (schedule == null || !policy.canAutoOpen(schedule, Instant.now()) || !sessionRepo.findByScheduleIdOrderByStartedAtDesc(scheduleId).isEmpty()) return;
        if (!university.canAutoOpen(schedule.getCourseClassId())) return;
        var session = AttendanceSession.builder().id(UUID.randomUUID()).scheduleId(scheduleId)
                .courseClassId(schedule.getCourseClassId()).status("OPEN").startedAt(Instant.now())
                .autoCloseAt(AttendancePolicyService.end(schedule).plusSeconds(1800)).build();
        issueQr(session);
        sessionRepo.save(session);
        audit.record(session, "AUTO_OPEN", null, session.getStartedAt());
    }

    @Transactional
    public void closeIfOverdue(UUID sessionId) {
        var session = sessionRepo.findByIdForUpdate(sessionId).orElse(null);
        if (session == null || !"OPEN".equals(session.getStatus())) return;
        var schedule = scheduleRepo.findById(session.getScheduleId()).orElse(null);
        if (schedule != null && session.getAutoCloseAt() == null && schedule.getDate() != null && schedule.getEndTime() != null) {
            session.setAutoCloseAt(schedule.getDate().atTime(schedule.getEndTime()).atZone(ZoneId.of("Asia/Ho_Chi_Minh")).toInstant().plusSeconds(1800));
            sessionRepo.save(session);
        }
        if (session.getAutoCloseAt() != null && !session.getAutoCloseAt().isAfter(Instant.now())) closeLocked(session, true);
    }

    private void closeLocked(AttendanceSession session, boolean automatic) {
        if ("CLOSED".equals(session.getStatus())) return;
        UUID sessionId = session.getId();
        var recorded = recordRepo.findBySessionId(sessionId).stream()
                .map(AttendanceRecord::getStudentId).collect(Collectors.toSet());
        // Persist absences and close the session in one transaction.
        var absent = (session.isRosterFrozen() ? java.util.List.<com.aface.attendance.entity.Enrollment>of() : enrollmentRepo.findByCourseClassId(session.getCourseClassId())).stream()
                .filter(e -> !recorded.contains(e.getStudentId()))
                .map(e -> AttendanceRecord.builder().id(UUID.randomUUID()).sessionId(sessionId)
                        .studentId(e.getStudentId()).status("ABSENT").build()).toList();
        recordRepo.saveAll(absent);
        session.setStatus("CLOSED");
        session.setRosterFrozen(true);
        session.setClosedAt(Instant.now());
        session.setQrTokenHash(null);
        session.setQrExpiresAt(null);
        sessionRepo.save(session);
        audit.record(session, automatic ? "AUTO_CLOSE" : "CLOSE", automatic ? null : access.currentUser(), session.getClosedAt());
        events.afterCommit(sessionId, Map.of("type", "session:closed", "sessionId", sessionId.toString(), "status", "CLOSED"));
    }

    @Transactional
    public Map<String, Object> reopen(UUID sessionId) {
        var session = lockedSession(sessionId);
        if (!"CLOSED".equals(session.getStatus())) throw new IllegalArgumentException("Phiên đang mở hoặc chưa được đóng xong");
        university.requireCanOpen(session.getCourseClassId());
        var schedule = scheduleRepo.findByIdForUpdate(session.getScheduleId()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch học"));
        var settings = policy.requireReopen(schedule, session);
        session.setStatus("OPEN");
        session.setClosedAt(null);
        var reopenedAt = Instant.now();
        session.setReopenedAt(reopenedAt);
        session.setAutoCloseAt(reopenedAt.plusSeconds(settings.getReopenDurationMinutes() * 60L));
        session.setReopenCount(session.getReopenCount() + 1);
        issueQr(session);
        sessionRepo.save(session);
        audit.record(session, "REOPEN", access.currentUser(), reopenedAt);
        return summary(session, true);
    }

    static void requireActive(AttendanceSession session) {
        if (session.getAutoCloseAt() == null || !session.getAutoCloseAt().isAfter(Instant.now()))
            throw new IllegalArgumentException("Phiên đã hết thời gian điểm danh. Vui lòng đợi hệ thống đóng phiên rồi mở lại.");
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getSession(UUID sessionId) {
        var session = sessionRepo.findById(sessionId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phiên điểm danh"));
        access.requireClass(session.getCourseClassId());
        return Map.of("session", summary(session, true), "records", reports.getRecords(sessionId));
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> list() {
        var classes = access.classIds();
        if (classes.isEmpty()) return List.of();
        return sessionRepo.findByCourseClassIdInOrderByStartedAtDesc(classes).stream().map(s -> summary(s, false)).toList();
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listBySchedule(UUID scheduleId) {
        var schedule = scheduleRepo.findById(scheduleId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch học"));
        access.requireClass(schedule.getCourseClassId());
        return sessionRepo.findByScheduleIdOrderByStartedAtDesc(scheduleId).stream().map(s -> summary(s, false)).toList();
    }

    private AttendanceSession lockedSession(UUID sessionId) {
        var session = sessionRepo.findByIdForUpdate(sessionId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phiên điểm danh"));
        access.requireClass(session.getCourseClassId());
        return session;
    }

    private void issueQr(AttendanceSession session) {
        session.setQrTokenHash(qrTokenUtil.generate(session.getId()));
        session.setQrExpiresAt(Instant.now().plusSeconds(qrTokenUtil.getExpirationSeconds()));
    }

    private Map<String, Object> summary(AttendanceSession session, boolean includeQr) {
        var schedule = scheduleRepo.findById(session.getScheduleId()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch học"));
        var courseClass = classRepo.findById(session.getCourseClassId()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp học phần"));
        var course = courseRepo.findById(courseClass.getCourseId()).orElse(null);
        var room = schedule.getRoomId() == null ? null : roomRepo.findById(schedule.getRoomId()).orElse(null);
        var records = recordRepo.findBySessionId(session.getId());
        long present = records.stream().filter(r -> Set.of("PRESENT", "LATE").contains(r.getStatus())).count();
        var students = records.stream().map(AttendanceRecord::getStudentId).collect(Collectors.toSet());
        if ("OPEN".equals(session.getStatus()) && !session.isRosterFrozen()) {
            enrollmentRepo.findByCourseClassId(session.getCourseClassId()).forEach(e -> students.add(e.getStudentId()));
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", session.getId());
        result.put("sessionId", session.getId());
        result.put("scheduleId", session.getScheduleId());
        result.put("status", session.getStatus());
        result.put("startedAt", session.getStartedAt());
        result.put("closedAt", session.getClosedAt());
        result.put("date", schedule.getDate());
        result.put("startTiet", schedule.getStartTiet());
        result.put("endTiet", schedule.getEndTiet());
        result.put("startTime", schedule.getStartTime());
        result.put("endTime", schedule.getEndTime());
        result.put("classCode", courseClass.getCode());
        result.put("courseClassId", courseClass.getId());
        var term = courseClass.getTermId() == null ? null : terms.findById(courseClass.getTermId()).orElse(null);
        result.put("termLabel", term == null ? "Chưa phân kỳ" : term.getAcademicYear() + " · " + term.getName());
        result.put("courseCode", course == null ? null : course.getCode());
        result.put("courseName", course == null ? null : course.getName());
        result.put("roomName", room == null ? null : room.getName());
        result.put("totalCount", students.size());
        result.put("presentCount", present);
        result.put("remainingCount", students.size() - present);
        result.put("autoCloseAt", session.getAutoCloseAt());
        boolean attendanceAllowed = policy.attendanceAllowed(schedule, session);
        result.put("reopenCount", session.getReopenCount());
        result.put("canReopen", !courseClass.isArchived() && (term == null || !term.isClosed()) && "CLOSED".equals(session.getStatus()) && policy.canReopen(schedule, session));
        result.put("attendanceAllowed", attendanceAllowed);
        if (includeQr) {
            result.put("qrToken", attendanceAllowed ? session.getQrTokenHash() : null);
            result.put("expiresAt", attendanceAllowed ? session.getQrExpiresAt() : null);
            result.put("expiresIn", qrTokenUtil.getExpirationSeconds());
        }
        return result;
    }
}
