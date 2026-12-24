-- Capture the assignment before a handover. A frozen null represents a lesson
-- with no assigned teacher, distinct from one still following the class.
ALTER TABLE schedules
    ADD COLUMN teacher_frozen BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN lesson_teacher_id UUID,
    ADD COLUMN lesson_teacher_name VARCHAR(255);

CREATE INDEX idx_schedules_former_teacher ON schedules(lesson_teacher_id, course_class_id)
    WHERE lesson_teacher_id IS NOT NULL;
