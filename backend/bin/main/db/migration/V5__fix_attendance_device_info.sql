-- Fix device_info column type mismatch (jsonb vs text) for Hibernate validation
ALTER TABLE attendance_records ALTER COLUMN device_info TYPE TEXT USING device_info::text;
