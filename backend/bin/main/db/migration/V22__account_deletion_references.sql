-- Preserve attendance and review history after the actor's account is deleted.
ALTER TABLE attendance_sessions
    DROP CONSTRAINT attendance_sessions_created_by_fkey,
    ADD FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE import_histories
    DROP CONSTRAINT import_histories_created_by_fkey,
    ADD FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE attendance_video_reviews
    DROP CONSTRAINT attendance_video_reviews_decided_by_fkey,
    ADD FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE attendance_requests
    DROP CONSTRAINT attendance_requests_decided_by_fkey,
    ADD FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE SET NULL;

-- Scan tickets belong to a single account and cannot be used after deletion.
ALTER TABLE face_scan_sessions
    DROP CONSTRAINT face_scan_sessions_user_id_fkey,
    ADD FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
