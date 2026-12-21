CREATE TABLE attendance_session_events (
    id UUID PRIMARY KEY,
    event_sequence BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
    session_id UUID NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
    type VARCHAR(30) NOT NULL CHECK (type IN ('OPEN','AUTO_OPEN','REOPEN','CLOSE','AUTO_CLOSE','RECONCILED','LEGACY_OPEN','LEGACY_CLOSE')),
    occurred_at TIMESTAMPTZ NOT NULL,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_name VARCHAR(255),
    auto_close_at TIMESTAMPTZ,
    reopen_number INT NOT NULL DEFAULT 0 CHECK (reopen_number >= 0)
);
CREATE INDEX idx_session_events_timeline ON attendance_session_events(session_id, occurred_at, event_sequence);
CREATE INDEX idx_sessions_class_started ON attendance_sessions(course_class_id, started_at DESC);

-- Older rows do not retain the complete sequence or source of opens/closes.
-- Preserve only timestamps that actually exist, explicitly labelled as legacy.
INSERT INTO attendance_session_events(id, session_id, type, occurred_at, actor_id, actor_name, reopen_number)
SELECT uuid_generate_v4(), s.id, 'LEGACY_OPEN', s.started_at, s.created_by,
       COALESCE(t.name, u.username), 0
FROM attendance_sessions s
LEFT JOIN users u ON u.id = s.created_by
LEFT JOIN teachers t ON t.user_id = u.id;

INSERT INTO attendance_session_events(id, session_id, type, occurred_at, reopen_number)
SELECT uuid_generate_v4(), id, 'LEGACY_CLOSE', closed_at, reopen_count
FROM attendance_sessions WHERE closed_at IS NOT NULL;
