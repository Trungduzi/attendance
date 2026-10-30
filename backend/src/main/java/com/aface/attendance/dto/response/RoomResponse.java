package com.aface.attendance.dto.response;

import lombok.*;

import java.util.UUID;

@Data @AllArgsConstructor @NoArgsConstructor @Builder
public class RoomResponse {
    private UUID id;
    private String name;
    private Double lat;
    private Double lng;
    private Integer radiusM;
}
