CREATE TABLE academic_terms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academic_year VARCHAR(30) NOT NULL,
    name VARCHAR(80) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    closed BOOLEAN NOT NULL DEFAULT FALSE,
    CHECK (end_date >= start_date),
    UNIQUE (academic_year, name)
);

-- Existing classes remain explicitly unassigned; never guess their academic year.
ALTER TABLE course_classes ADD COLUMN term_id UUID REFERENCES academic_terms(id);
ALTER TABLE course_classes ADD COLUMN capacity INTEGER CHECK (capacity > 0);
ALTER TABLE course_classes ADD COLUMN warning_percent INTEGER NOT NULL DEFAULT 20 CHECK (warning_percent BETWEEN 1 AND 100);
ALTER TABLE course_classes ADD COLUMN archived BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE course_classes DROP CONSTRAINT course_classes_code_key;
CREATE UNIQUE INDEX uq_class_term_code ON course_classes(term_id, code) WHERE term_id IS NOT NULL;
CREATE UNIQUE INDEX uq_class_legacy_code ON course_classes(code) WHERE term_id IS NULL;
CREATE INDEX idx_class_term ON course_classes(term_id);

ALTER TABLE enrollments ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','WITHDRAWN'));
ALTER TABLE enrollments ADD COLUMN study_type VARCHAR(20) NOT NULL DEFAULT 'REGULAR' CHECK (study_type IN ('REGULAR','RETAKE','IMPROVEMENT'));
ALTER TABLE enrollments ADD COLUMN withdrawn_at TIMESTAMPTZ;
ALTER TABLE enrollments ADD COLUMN withdrawal_reason TEXT;
CREATE INDEX idx_enrollment_active_class ON enrollments(course_class_id) WHERE status = 'ACTIVE';

-- Once closed, the saved attendance records define the roster, even on reopening.
ALTER TABLE attendance_sessions ADD COLUMN roster_frozen BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE attendance_sessions SET roster_frozen = TRUE WHERE status = 'CLOSED' OR reopen_count > 0;
CREATE INDEX idx_session_class_schedule ON attendance_sessions(course_class_id, schedule_id, started_at DESC);
CREATE INDEX idx_record_session_status ON attendance_records(session_id, status);

CREATE TABLE academic_audit (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    class_id UUID REFERENCES course_classes(id),
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(60) NOT NULL,
    details TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_academic_audit_class ON academic_audit(class_id, created_at DESC);

-- A directory deletion or import rollback must not erase attendance history.
ALTER TABLE attendance_records DROP CONSTRAINT attendance_records_student_id_fkey;
ALTER TABLE attendance_records ADD CONSTRAINT attendance_records_student_id_fkey FOREIGN KEY (student_id) REFERENCES students(id);
ALTER TABLE attendance_sessions DROP CONSTRAINT attendance_sessions_schedule_id_fkey;
ALTER TABLE attendance_sessions ADD CONSTRAINT attendance_sessions_schedule_id_fkey FOREIGN KEY (schedule_id) REFERENCES schedules(id);
ALTER TABLE attendance_sessions DROP CONSTRAINT attendance_sessions_course_class_id_fkey;
ALTER TABLE attendance_sessions ADD CONSTRAINT attendance_sessions_course_class_id_fkey FOREIGN KEY (course_class_id) REFERENCES course_classes(id);
