ALTER TABLE face_scan_sessions ADD COLUMN created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX idx_face_scan_user_created ON face_scan_sessions(user_id, created_at);
