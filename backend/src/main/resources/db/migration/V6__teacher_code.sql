ALTER TABLE teachers ADD COLUMN code VARCHAR(30);
UPDATE teachers SET code = 'LEGACY-' || SUBSTRING(id::text FROM 1 FOR 8) WHERE code IS NULL;
ALTER TABLE teachers ALTER COLUMN code SET NOT NULL;
ALTER TABLE teachers ADD CONSTRAINT uk_teachers_code UNIQUE (code);
ALTER TABLE import_histories DROP CONSTRAINT IF EXISTS import_histories_type_check;
ALTER TABLE import_histories ADD CONSTRAINT import_histories_type_check CHECK (type IN ('STUDENT', 'TEACHER', 'TIMETABLE'));
