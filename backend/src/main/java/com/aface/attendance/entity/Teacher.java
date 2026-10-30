package com.aface.attendance.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "teachers")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Teacher {
    @Id
    private UUID id;
    @Column(name = "user_id", unique = true)
    private UUID userId;
    @Column(nullable = false, unique = true, length = 30)
    private String code;
    @Column(nullable = false)
    private String name;
    @Column(unique = true)
    private String email;
    @Column(name = "created_at")
    private Instant createdAt;
    @PrePersist
    void prePersist() { if (id==null) id=UUID.randomUUID(); createdAt=Instant.now(); }
}
