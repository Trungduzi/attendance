package com.aface.attendance.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.util.List;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class StudentImportPreviewResponse {
    private int totalRows;
    private int validRows;
    private int errorRows;
    private List<RowPreview> preview;

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class RowPreview {
        private int rowNum;
        private String mssv;
        private String name;
        private String className;
        private String courseYear;
        private String email;
        private List<String> errors;
        private boolean valid;
        private boolean newClass;
        private String skipReason;
    }
}
