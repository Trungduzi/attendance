package com.aface.attendance.service;

import com.aface.attendance.repository.AttendanceSessionRepository;
import com.aface.attendance.repository.ScheduleRepository;
import java.time.LocalDate;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class AttendanceAutoCloser {
    private final AttendanceSessionRepository sessions;
    private final AttendanceSessionService service;
    private final ScheduleRepository schedules;
    private final AttendancePolicyService policy;

    @Scheduled(fixedDelayString = "${app.attendance.auto-close-poll-ms:15000}")
    public void closeExpired() {
        for (var schedule : schedules.findByDate(LocalDate.now(AttendancePolicyService.ZONE))) {
            if (!policy.canAutoOpen(schedule, Instant.now())) continue;
            try { service.autoOpen(schedule.getId()); }
            catch (Exception e) { log.error("Không thể tự mở điểm danh cho lịch {}", schedule.getId(), e); }
        }
        for (var session : sessions.findByStatus("OPEN")) {
            try { service.closeIfOverdue(session.getId()); }
            catch (Exception e) { log.error("Không thể đóng phiên điểm danh {}", session.getId(), e); }
        }
    }
}
