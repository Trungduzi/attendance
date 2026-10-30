package com.aface.attendance.dto.response;

import lombok.*;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RoomImportPreviewResponse {
    private int totalRows;
    private int validRows;
    private int errorRows;
    private List<RowPreview> preview;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RowPreview {
        private int rowNum;
        private String name;
        private Double lat;
        private Double lng;
        private Integer radiusM;
        private String mapping;
        private List<String> errors;
        private boolean valid;
    }
}
