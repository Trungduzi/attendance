CREATE TABLE face_reference_images (
    student_id UUID PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE,
    image_data BYTEA NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
