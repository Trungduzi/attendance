ALTER TABLE course_classes ADD COLUMN import_rolled_back boolean NOT NULL DEFAULT false;

UPDATE course_classes c SET import_rolled_back = true
WHERE EXISTS (
    SELECT 1 FROM import_history_details d JOIN import_histories h ON h.id = d.history_id
    WHERE h.type = 'TIMETABLE' AND h.status = 'ROLLED_BACK' AND d.status = 'CREATED'
      AND cast(d.created_ids AS jsonb) @> jsonb_build_array('class:' || c.id::text)
)
  AND NOT EXISTS (SELECT 1 FROM schedules s WHERE s.course_class_id = c.id)
  AND NOT EXISTS (SELECT 1 FROM enrollments e WHERE e.course_class_id = c.id)
  AND NOT EXISTS (SELECT 1 FROM attendance_sessions a WHERE a.course_class_id = c.id)
  AND NOT EXISTS (SELECT 1 FROM academic_audit a WHERE a.class_id = c.id);

DROP INDEX uq_class_term_code;
DROP INDEX uq_class_legacy_code;
CREATE UNIQUE INDEX uq_class_term_code ON course_classes(term_id, code) WHERE term_id IS NOT NULL AND NOT import_rolled_back;
CREATE UNIQUE INDEX uq_class_legacy_code ON course_classes(code) WHERE term_id IS NULL AND NOT import_rolled_back;
