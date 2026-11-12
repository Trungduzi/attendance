CREATE TABLE attendance_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    manual_open_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    minutes_before_start INTEGER NOT NULL DEFAULT 30 CHECK (minutes_before_start BETWEEN 0 AND 1440),
    minutes_after_start INTEGER NOT NULL DEFAULT 1440 CHECK (minutes_after_start BETWEEN 0 AND 1440),
    reopen_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    reopen_within_days INTEGER NOT NULL DEFAULT 0 CHECK (reopen_within_days BETWEEN 0 AND 365),
    reopen_duration_minutes INTEGER NOT NULL DEFAULT 30 CHECK (reopen_duration_minutes BETWEEN 1 AND 1440),
    max_reopens INTEGER NOT NULL DEFAULT 3 CHECK (max_reopens BETWEEN 1 AND 100)
);
INSERT INTO attendance_settings(id) VALUES (1);
ALTER TABLE attendance_sessions ADD COLUMN reopen_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE attendance_sessions ADD COLUMN reopened_at TIMESTAMPTZ;
