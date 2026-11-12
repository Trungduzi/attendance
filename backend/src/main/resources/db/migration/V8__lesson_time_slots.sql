CREATE TABLE lesson_time_slots (
    start_tiet INTEGER NOT NULL,
    end_tiet INTEGER NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    PRIMARY KEY (start_tiet, end_tiet),
    CHECK (start_tiet > 0 AND end_tiet >= start_tiet),
    CHECK (end_time > start_time)
);
