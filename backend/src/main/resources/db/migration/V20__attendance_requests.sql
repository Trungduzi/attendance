CREATE TABLE attendance_requests (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 student_id UUID NOT NULL REFERENCES students(id),
 schedule_id UUID NOT NULL REFERENCES schedules(id),
 session_id UUID REFERENCES attendance_sessions(id),
 type VARCHAR(16) NOT NULL CHECK (type IN ('LEAVE','APPEAL')),
 reason VARCHAR(2000) NOT NULL,
 status VARCHAR(16) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 decided_at TIMESTAMPTZ,
 decided_by UUID REFERENCES users(id),
 decision_reason VARCHAR(1000),
 attachment_name VARCHAR(255),
 attachment_type VARCHAR(32),
 attachment_data BYTEA
);
CREATE UNIQUE INDEX attendance_requests_one_pending ON attendance_requests(student_id, schedule_id, type) WHERE status='PENDING';
CREATE INDEX attendance_requests_schedule ON attendance_requests(schedule_id, status, created_at DESC);
