package com.aface.attendance.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "rooms")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Room {
    @Id
    private UUID id;
    @Column(nullable = false, unique = true)
    private String name;
    private Double lat;
    private Double lng;
    @Column(name = "radius_m", nullable = false)
    private Integer radiusM;
    @Column(name = "created_at")
    private Instant createdAt;
    @PrePersist
    void prePersist() { if (id==null) id=UUID.randomUUID(); if (radiusM==null) radiusM=100; createdAt=Instant.now(); }
}
