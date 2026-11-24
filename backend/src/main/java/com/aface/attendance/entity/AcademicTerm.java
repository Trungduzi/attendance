package com.aface.attendance.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.util.UUID;

@Entity @Table(name = "academic_terms")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class AcademicTerm {
    @Id private UUID id;
    private String academicYear;
    private String name;
    private LocalDate startDate;
    private LocalDate endDate;
    private boolean closed;
    @PrePersist void init() { if (id == null) id = UUID.randomUUID(); }
}
