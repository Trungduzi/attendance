CREATE TABLE attendance_images (
    record_id UUID PRIMARY KEY REFERENCES attendance_records(id) ON DELETE CASCADE,
    image_data BYTEA NOT NULL
);
