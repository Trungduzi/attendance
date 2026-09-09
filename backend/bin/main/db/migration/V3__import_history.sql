-- V3 - Lịch sử import để rollback (docx:3 check + map DB)
CREATE TABLE import_histories (
    id UUID PRIMARY KEY,
    type VARCHAR(20) NOT NULL CHECK (type IN ('STUDENT','TIMETABLE')),
    filename VARCHAR(255),
    total_rows INT NOT NULL DEFAULT 0,
    created_count INT NOT NULL DEFAULT 0,
    updated_count INT NOT NULL DEFAULT 0,
    error_count INT NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('COMPLETED','ROLLED_BACK')),
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    rolled_back_at TIMESTAMPTZ
);
CREATE INDEX idx_import_histories_type ON import_histories(type);
CREATE INDEX idx_import_histories_created_at ON import_histories(created_at);

CREATE TABLE import_history_details (
    id UUID PRIMARY KEY,
    history_id UUID NOT NULL REFERENCES import_histories(id) ON DELETE CASCADE,
    row_num INT NOT NULL,
    data JSONB,
    old_data JSONB,
    status VARCHAR(20) NOT NULL CHECK (status IN ('CREATED','UPDATED','ERROR')),
    error_message VARCHAR(500),
    created_ids JSONB -- lưu ids đã tạo để rollback: {"userId": "...", "studentId": "...", "courseId": "...", "classId": "...", "scheduleId": "..."}
);
CREATE INDEX idx_import_details_history ON import_history_details(history_id);
