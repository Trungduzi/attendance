package com.aface.attendance.entity;

import lombok.*;
import java.io.Serializable;
import java.util.UUID;

@Data @NoArgsConstructor @AllArgsConstructor
public class EnrollmentId implements Serializable {
    private UUID studentId;
    private UUID courseClassId;
}
