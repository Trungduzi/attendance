package com.aface.attendance.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@org.hibernate.annotations.SoftDelete(strategy = org.hibernate.annotations.SoftDeleteType.ACTIVE, columnName = "is_visible")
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
    @Column(length = 30)
    private String phone;
    @Column(name = "created_at")
    private Instant createdAt;

    public static String normalizePhone(String value) {
        if (value == null || value.isBlank()) return null;
        String phone = value.strip();
        if (phone.length() > 30) throw new IllegalArgumentException("Số điện thoại tối đa 30 ký tự");
        return phone;
    }

    @PrePersist
    void prePersist() { if (id==null) id=UUID.randomUUID(); createdAt=Instant.now(); }
}
