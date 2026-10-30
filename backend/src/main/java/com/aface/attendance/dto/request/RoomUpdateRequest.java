package com.aface.attendance.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.Data;

@Data
public class RoomUpdateRequest {
    private String name; // optional rename
    @Min(value = -90, message = "Lat phải từ -90 đến 90")
    @Max(value = 90, message = "Lat phải từ -90 đến 90")
    private Double lat;
    @Min(value = -180, message = "Lng phải từ -180 đến 180")
    @Max(value = 180, message = "Lng phải từ -180 đến 180")
    private Double lng;
    @Min(value = 10, message = "Bán kính tối thiểu 10m")
    @Max(value = 1000, message = "Bán kính tối đa 1000m")
    private Integer radiusM;
}
