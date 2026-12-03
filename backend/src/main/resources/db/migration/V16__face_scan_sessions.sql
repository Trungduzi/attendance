CREATE TABLE face_scan_sessions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    schedule_id UUID NOT NULL REFERENCES schedules(id),
    attendance_session_id UUID NOT NULL REFERENCES attendance_sessions(id),
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ
);
CREATE INDEX idx_face_scan_expiry ON face_scan_sessions(expires_at);
