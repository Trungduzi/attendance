package com.aface.attendance.dto.response;

import lombok.*;
import java.util.List;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class TeacherImportPreviewResponse {
    private int totalRows;
    private int validRows;
    private int errorRows;
    private List<RowPreview> preview;

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class RowPreview {
        private int rowNum;
        private String code;
        private String name;
        private String email;
        private List<String> errors;
        private boolean valid;
    }
}
