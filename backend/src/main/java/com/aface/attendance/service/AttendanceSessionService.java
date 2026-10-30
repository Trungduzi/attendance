package com.aface.attendance.service;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.entity.AttendanceRecord;
import com.aface.attendance.entity.AttendanceSession;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.*;
import com.aface.attendance.util.QrTokenUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class AttendanceSessionService {

    private final AttendanceSessionRepository sessionRepo;
    private final AttendanceRecordRepository recordRepo;
    private final ScheduleRepository scheduleRepo;
    private final CourseClassRepository classRepo;
    private final EnrollmentRepository enrollmentRepo;
    private final StudentRepository studentRepo;
    private final QrTokenUtil qrTokenUtil;
    private final SimpMessagingTemplate messagingTemplate;

    @Transactional
    public Map<String, Object> create(UUID scheduleId) {
        var schedule = scheduleRepo.findById(scheduleId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch học"));
        var cc = classRepo.findById(schedule.getCourseClassId()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp HP"));
        UUID actor = getCurrentUserId();
        AttendanceSession session = AttendanceSession.builder()
                .id(UUID.randomUUID())
                .scheduleId(scheduleId)
                .courseClassId(cc.getId())
                .status("OPEN")
                .createdBy(actor)
                .startedAt(Instant.now())
                .build();
        // tạo QR 30s
        String qrToken = qrTokenUtil.generate(session.getId());
        session.setQrTokenHash(qrToken); // lưu raw để so sánh, có thể hash nếu cần
        session.setQrExpiresAt(Instant.now().plusSeconds(qrTokenUtil.getExpirationSeconds()));
        sessionRepo.save(session);
        return Map.of("sessionId", session.getId().toString(), "qrToken", qrToken, "expiresAt", session.getQrExpiresAt().toString(), "expiresIn", qrTokenUtil.getExpirationSeconds());
    }

    @Transactional
    public Map<String, Object> refreshQr(UUID sessionId) {
        var session = sessionRepo.findById(sessionId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phiên"));
        if (!"OPEN".equals(session.getStatus())) throw new IllegalArgumentException("Phiên đã đóng");
        String qrToken = qrTokenUtil.generate(sessionId);
        session.setQrTokenHash(qrToken);
        session.setQrExpiresAt(Instant.now().plusSeconds(qrTokenUtil.getExpirationSeconds()));
        sessionRepo.save(session);
        return Map.of("qrToken", qrToken, "expiresAt", session.getQrExpiresAt().toString(), "expiresIn", qrTokenUtil.getExpirationSeconds());
    }

    @Transactional
    public Map<String, Object> close(UUID sessionId) {
        var session = sessionRepo.findById(sessionId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phiên"));
        session.setStatus("CLOSED");
        session.setClosedAt(Instant.now());
        sessionRepo.save(session);
        long present = recordRepo.countBySessionId(sessionId);
        try {
            messagingTemplate.convertAndSend("/topic/session/" + sessionId, Map.of("type", "session:closed", "sessionId", sessionId.toString(), "status", "CLOSED"));
            log.debug("WS emit session:closed {}", sessionId);
        } catch (Exception e) { log.warn("WS close emit failed {}", e.getMessage()); }
        return Map.of("sessionId", sessionId.toString(), "status", "CLOSED", "presentCount", present);
    }

    public Map<String, Object> getSession(UUID sessionId) {
        var session = sessionRepo.findById(sessionId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phiên"));
        var records = recordRepo.findBySessionId(sessionId);
        return Map.of("session", session, "records", records, "presentCount", records.size());
    }

    public List<Map<String, Object>> listBySchedule(UUID scheduleId) {
        return sessionRepo.findByScheduleId(scheduleId).stream().map(s -> Map.<String,Object>of("id", s.getId().toString(), "status", s.getStatus(), "startedAt", s.getStartedAt().toString())).toList();
    }

    private UUID getCurrentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof User u) return u.getId();
        if (auth != null && auth.getPrincipal() instanceof String s) try { return UUID.fromString(s); } catch(Exception e){ return null; }
        return null;
    }
}
