package com.aface.attendance.dto.request;

import lombok.Data;

import java.util.List;

@Data
public class RoomImportConfirmRequest {
    private List<Row> rows;

    @Data
    public static class Row {
        private String name;
        private Double lat;
        private Double lng;
        private Integer radiusM;
    }
}
