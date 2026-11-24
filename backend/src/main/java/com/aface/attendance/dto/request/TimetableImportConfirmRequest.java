package com.aface.attendance.dto.request;

import lombok.Data;
import java.util.List;

@Data
public class TimetableImportConfirmRequest {
    private java.util.UUID termId;
    private List<Row> rows;

    @Data
    public static class Row {
        private String maHP;
        private String tenHP;
        private String lopHP;
        private String giaoVien;
        private String ngay; // yyyy-MM-dd or dd/MM/yyyy
        private String tietBD;
        private String tietKT;
        private String phong;
    }
}
