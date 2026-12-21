package com.aface.attendance.service;

import com.aface.attendance.entity.AttendanceSession;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.AttendanceSessionRepository;
import com.aface.attendance.repository.TeacherRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;

/** Append-only lifecycle snapshots, committed atomically with the session change. */
@Service
@RequiredArgsConstructor
public class AttendanceSessionAuditService {
    private final JdbcTemplate jdbc;
    private final AttendanceSessionRepository sessions;
    private final TeacherRepository teachers;

    @Transactional(propagation = Propagation.MANDATORY)
    public void record(AttendanceSession session, String type, User actor, Instant occurredAt) {
        // JDBC shares the JPA transaction; flush a new session before its event's FK.
        sessions.flush();
        String actorName = actor == null ? null : teachers.findByUserId(actor.getId())
                .map(t -> t.getName()).orElse(actor.getUsername());
        jdbc.update("""
                INSERT INTO attendance_session_events
                    (id, session_id, type, occurred_at, actor_id, actor_name, auto_close_at, reopen_number)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """, UUID.randomUUID(), session.getId(), type, Timestamp.from(occurredAt),
                actor == null ? null : actor.getId(), actorName,
                session.getAutoCloseAt() == null ? null : Timestamp.from(session.getAutoCloseAt()), session.getReopenCount());
    }
}
