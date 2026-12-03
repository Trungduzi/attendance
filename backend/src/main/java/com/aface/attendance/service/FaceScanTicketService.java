package com.aface.attendance.service;

import com.aface.attendance.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class FaceScanTicketService {
    private final JdbcTemplate jdbc;
    private UUID userId() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || !(auth.getPrincipal() instanceof User user) || user.getId() == null) throw new IllegalArgumentException("Vui lòng đăng nhập lại.");
        return user.getId();
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Map<String, Object> issue(UUID scheduleId, UUID sessionId) {
        UUID userId = userId();
        if (scheduleId == null || sessionId == null) throw new IllegalArgumentException("Phiên quét không hợp lệ.");
        // A database lock makes issuance limits work across tabs and backend instances.
        jdbc.queryForObject("SELECT id FROM users WHERE id = ? FOR UPDATE", UUID.class, userId);
        Instant now = Instant.now();
        Long recent = jdbc.queryForObject("SELECT COUNT(*) FROM face_scan_sessions WHERE user_id = ? AND created_at > ?",
                Long.class, userId, Timestamp.from(now.minusSeconds(60)));
        if (recent != null && recent >= 6)
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Bạn đã thử quét nhiều lần. Vui lòng chờ một phút rồi thử lại.");
        UUID ticket = UUID.randomUUID(); Instant expiresAt = now.plusSeconds(90);
        jdbc.update("DELETE FROM face_scan_sessions WHERE expires_at < ?", Timestamp.from(now.minusSeconds(86400)));
        jdbc.update("UPDATE face_scan_sessions SET consumed_at = ? WHERE user_id = ? AND consumed_at IS NULL",
                Timestamp.from(now), userId);
        jdbc.update("INSERT INTO face_scan_sessions(id,user_id,schedule_id,attendance_session_id,expires_at,created_at) VALUES (?,?,?,?,?,?)",
                ticket, userId, scheduleId, sessionId, Timestamp.from(expiresAt), Timestamp.from(now));
        return Map.of("scanTicket", ticket, "expiresAt", expiresAt);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public UUID consume(UUID ticket, UUID scheduleId) {
        if (ticket == null || scheduleId == null) throw new IllegalArgumentException("Phiên quét không hợp lệ. Vui lòng quét lại mã QR.");
        var rows = jdbc.query("UPDATE face_scan_sessions SET consumed_at = ? WHERE id = ? AND user_id = ? AND schedule_id = ? AND consumed_at IS NULL AND expires_at > ? RETURNING attendance_session_id",
                (rs, row) -> rs.getObject(1, UUID.class), Timestamp.from(Instant.now()), ticket, userId(), scheduleId, Timestamp.from(Instant.now()));
        if (rows.isEmpty()) throw new IllegalArgumentException("Phiên quét đã hết hạn hoặc đã sử dụng. Vui lòng quét lại mã QR.");
        return rows.getFirst();
    }
}
