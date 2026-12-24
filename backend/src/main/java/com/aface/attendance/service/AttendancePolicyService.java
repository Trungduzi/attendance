package com.aface.attendance.service;

import com.aface.attendance.entity.AttendanceSettings;
import com.aface.attendance.entity.AttendanceSession;
import com.aface.attendance.entity.Schedule;
import com.aface.attendance.repository.AttendanceSettingsRepository;
import com.aface.attendance.repository.AttendanceSessionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;

@Service
@RequiredArgsConstructor
public class AttendancePolicyService {
    static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private final AttendanceSettingsRepository settings;
    private final AttendanceSessionRepository sessions;

    @Transactional(readOnly = true)
    public AttendanceSettings get() { return settings.findById(1).orElseThrow(() -> new IllegalStateException("Chưa có cấu hình điểm danh")); }

    @Transactional
    public AttendanceSettings update(Boolean enabled, Integer before, Integer after, Boolean reopen, Integer days, Integer duration, Integer max) {
        if (enabled == null || before == null || after == null || before < 0 || before > 1440 || after < 0 || after > 1440 || reopen == null || days == null || days < 0 || days > 365 || duration == null || duration < 1 || duration > 1440 || max == null || max < 1 || max > 100)
            throw new IllegalArgumentException("Vui lòng kiểm tra các giới hạn số phút, số ngày và số lần.");
        var value = get();
        value.setManualOpenEnabled(enabled); value.setMinutesBeforeStart(before); value.setMinutesAfterStart(after);
        value.setReopenEnabled(reopen); value.setReopenWithinDays(days); value.setReopenDurationMinutes(duration); value.setMaxReopens(max);
        return settings.save(value);
    }

    @Transactional
    public AttendanceSettings updateRosterPermission(boolean enabled) {
        var value = get();
        value.setTeacherRosterManagementEnabled(enabled);
        return settings.save(value);
    }

    static Instant start(Schedule s) {
        if (s.getDate() == null || s.getStartTime() == null || s.getEndTime() == null || !s.getEndTime().isAfter(s.getStartTime()))
            throw new IllegalArgumentException("Chưa có giờ học hợp lệ. Vui lòng liên hệ quản trị viên để đồng bộ khung giờ.");
        return s.getDate().atTime(s.getStartTime()).atZone(ZONE).toInstant();
    }
    static Instant end(Schedule s) {
        if (s.getDate() == null || s.getEndTime() == null)
            throw new IllegalArgumentException("Chưa có giờ kết thúc ca học. Vui lòng liên hệ quản trị viên để đồng bộ khung giờ.");
        return s.getDate().atTime(s.getEndTime()).atZone(ZONE).toInstant();
    }

    // Only a deliberate reopening at or after the end of class gets a separate window.
    static Instant closeDeadline(Schedule schedule, AttendanceSession session) {
        Instant stored = session.getAutoCloseAt();
        if (schedule == null || schedule.getDate() == null || schedule.getEndTime() == null) return stored;
        Instant end = end(schedule);
        if (session.getReopenCount() > 0 && session.getReopenedAt() != null && !session.getReopenedAt().isBefore(end))
            return stored;
        return stored == null || stored.isAfter(end) ? end : stored;
    }

    static boolean manualAllowed(Schedule s, AttendanceSettings p, Instant now) {
        Instant start = start(s);
        return p.isManualOpenEnabled() && s.getDate().equals(now.atZone(ZONE).toLocalDate()) && now.isBefore(end(s))
                && !now.isBefore(start.minusSeconds(p.getMinutesBeforeStart() * 60L))
                && !now.isAfter(start.plusSeconds(p.getMinutesAfterStart() * 60L));
    }
    public boolean canManualOpen(Schedule s) {
        try { return manualAllowed(s, get(), Instant.now()); } catch (IllegalArgumentException e) { return false; }
    }
    public void requireManualOpen(Schedule s) {
        if (!Instant.now().isBefore(end(s))) throw new IllegalArgumentException("Ca học đã kết thúc, không thể mở phiên điểm danh mới.");
        if (!canManualOpen(s)) throw new IllegalArgumentException("Chưa đến thời gian hoặc quản trị viên không cho phép giảng viên mở điểm danh.");
    }
    static boolean autoWindow(Schedule s, Instant now) {
        Instant start = start(s), end = end(s);
        return s.getDate().equals(now.atZone(ZONE).toLocalDate()) && !now.isBefore(start.minusSeconds(1800)) && now.isBefore(end);
    }
    public boolean canAutoOpen(Schedule s, Instant now) {
        try { return autoWindow(s, now); } catch (IllegalArgumentException e) { return false; }
    }
    public AttendanceSettings requireReopen(Schedule s, AttendanceSession session) {
        var p = get();
        start(s);
        LocalDate today = LocalDate.now(ZONE);
        int count = Math.max(session.getReopenCount(), sessions.findByScheduleId(s.getId()).stream().mapToInt(AttendanceSession::getReopenCount).sum());
        if ((!autoWindow(s, Instant.now()) && Instant.now().isBefore(start(s)) && !manualAllowed(s, p, Instant.now())) || !p.isReopenEnabled() || today.isBefore(s.getDate()) || today.isAfter(s.getDate().plusDays(p.getReopenWithinDays())) || count >= p.getMaxReopens())
            throw new IllegalArgumentException("Không được mở lại: kiểm tra quyền, số ngày và số lần mở lại do quản trị viên cấu hình.");
        return p;
    }
    public boolean canReopen(Schedule s, AttendanceSession session) {
        try { requireReopen(s, session); return true; } catch (IllegalArgumentException e) { return false; }
    }
    public boolean attendanceAllowed(Schedule s, AttendanceSession session) {
        return attendanceAllowed(s, session, Instant.now());
    }
    boolean attendanceAllowed(Schedule s, AttendanceSession session, Instant now) {
        if (session == null || !"OPEN".equals(session.getStatus()) || session.getAutoCloseAt() == null
                || !now.isBefore(closeDeadline(s, session))) return false;
        try {
            start(s);
            if (session.getReopenCount() > 0) {
                var p = get();
                LocalDate reopenedDate = session.getReopenedAt() == null ? null : session.getReopenedAt().atZone(ZONE).toLocalDate();
                return p.isReopenEnabled() && reopenedDate != null && !reopenedDate.isBefore(s.getDate()) && !reopenedDate.isAfter(s.getDate().plusDays(p.getReopenWithinDays()));
            }
            return autoWindow(s, now) || manualAllowed(s, get(), now);
        } catch (IllegalArgumentException e) { return false; }
    }
    public void requireAttendance(Schedule s, AttendanceSession session) {
        if (!attendanceAllowed(s, session)) throw new IllegalArgumentException("Chưa đến thời gian hoặc phiên điểm danh không còn hiệu lực.");
    }
}
