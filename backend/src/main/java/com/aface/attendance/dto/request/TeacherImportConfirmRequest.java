package com.aface.attendance.dto.request;

import jakarta.validation.constraints.NotEmpty;
import lombok.Data;
import java.util.List;

@Data
public class TeacherImportConfirmRequest {
    @NotEmpty
    private List<Row> rows;

    @Data
    public static class Row {
        private String code;
        private String name;
        private String email;
    }
}
