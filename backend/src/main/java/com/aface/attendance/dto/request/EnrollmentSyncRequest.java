package com.aface.attendance.dto.request;

import lombok.Data;
import java.util.List;

@Data
public class EnrollmentSyncRequest {
    private java.util.UUID termId;
    private String studyType;
    private List<Row> rows;
    @Data
    public static class Row {
        private String mssv;
        private String lopHP;
    }
}
