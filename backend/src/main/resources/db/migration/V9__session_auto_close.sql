ALTER TABLE attendance_sessions ADD COLUMN auto_close_at TIMESTAMPTZ;
UPDATE attendance_sessions a SET auto_close_at = ((s.date + s.end_time) AT TIME ZONE 'Asia/Ho_Chi_Minh') + INTERVAL '30 minutes'
FROM schedules s WHERE a.schedule_id = s.id AND a.status = 'OPEN' AND s.date IS NOT NULL AND s.end_time IS NOT NULL;
CREATE INDEX idx_sessions_auto_close ON attendance_sessions(auto_close_at) WHERE status = 'OPEN';
