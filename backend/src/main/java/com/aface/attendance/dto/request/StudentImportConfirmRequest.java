package com.aface.attendance.dto.request;

import jakarta.validation.constraints.NotEmpty;
import lombok.Data;
import java.util.List;

@Data
public class StudentImportConfirmRequest {
    @NotEmpty
    private List<StudentImportRow> rows;

    @Data
    public static class StudentImportRow {
        private String mssv;
        private String name;
        private String className;
        private String courseYear;
        private String email;
    }
}
