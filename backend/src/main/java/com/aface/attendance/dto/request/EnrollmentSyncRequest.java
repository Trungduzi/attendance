package com.aface.attendance.dto.request;

import lombok.Data;
import java.util.List;

@Data
public class EnrollmentSyncRequest {
    private List<Row> rows;
    @Data
    public static class Row {
        private String mssv;
        private String lopHP;
    }
}
