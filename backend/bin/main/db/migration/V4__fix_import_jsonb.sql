-- Fix jsonb columns to text for easier JPA mapping (or keep jsonb but allow text insert via cast)
ALTER TABLE import_history_details ALTER COLUMN data TYPE TEXT USING data::text;
ALTER TABLE import_history_details ALTER COLUMN old_data TYPE TEXT USING old_data::text;
ALTER TABLE import_history_details ALTER COLUMN created_ids TYPE TEXT USING created_ids::text;
