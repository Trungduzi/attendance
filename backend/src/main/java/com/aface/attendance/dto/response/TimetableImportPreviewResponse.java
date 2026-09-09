package com.aface.attendance.dto.response;

import lombok.*;
import java.util.List;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class TimetableImportPreviewResponse {
    private int totalRows;
    private int validRows;
    private int errorRows;
    private List<RowPreview> preview;

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class RowPreview {
        private int rowNum;
        private String maHP;
        private String tenHP;
        private String lopHP;
        private String giaoVien;
        private String ngay;
        private String tietBD;
        private String tietKT;
        private String phong;
        private List<String> errors;
        private Mapping mapping;
        private boolean valid;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class Mapping {
        private String course; // sẽ tạo mới / đã tồn tại / lỗi
        private String courseClass;
        private String teacher;
        private String room;
        private String schedule;
    }
}
