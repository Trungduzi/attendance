ALTER TABLE attendance_records ADD COLUMN manual_override BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE attendance_records ADD COLUMN manual_reason TEXT;
ALTER TABLE attendance_records ADD COLUMN manual_updated_at TIMESTAMPTZ;
ALTER TABLE attendance_records ADD COLUMN manual_updated_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE attendance_records ADD COLUMN checked_in_at TIMESTAMPTZ;
UPDATE attendance_records SET checked_in_at = created_at WHERE status IN ('PRESENT', 'LATE');

CREATE TABLE attendance_adjustments (
    id UUID PRIMARY KEY,
    record_id UUID NOT NULL REFERENCES attendance_records(id) ON DELETE CASCADE,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    previous_status VARCHAR(20) NOT NULL,
    new_status VARCHAR(20) NOT NULL,
    reason TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);
