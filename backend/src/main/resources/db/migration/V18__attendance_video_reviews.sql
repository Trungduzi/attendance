CREATE TABLE attendance_video_reviews (
    id UUID PRIMARY KEY,
    session_id UUID NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL CHECK (status IN ('PENDING','APPROVED','REJECTED')),
    reason VARCHAR(1000) NOT NULL,
    image_data BYTEA NOT NULL,
    confidence DOUBLE PRECISION NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    decided_at TIMESTAMPTZ,
    decided_by UUID REFERENCES users(id),
    decision_reason VARCHAR(1000),
    UNIQUE (session_id, student_id)
);
CREATE INDEX idx_video_review_session_status ON attendance_video_reviews(session_id,status);
