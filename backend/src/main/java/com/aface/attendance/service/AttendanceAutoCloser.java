package com.aface.attendance.service;

import com.aface.attendance.repository.AttendanceSessionRepository;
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

    @Scheduled(fixedDelayString = "${app.attendance.auto-close-poll-ms:15000}")
    public void closeExpired() {
        for (var session : sessions.findByStatus("OPEN")) {
            try { service.closeIfOverdue(session.getId()); }
            catch (Exception e) { log.error("Không thể đóng phiên điểm danh {}", session.getId(), e); }
        }
    }
}
