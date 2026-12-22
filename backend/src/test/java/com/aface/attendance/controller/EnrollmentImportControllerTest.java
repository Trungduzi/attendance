package com.aface.attendance.controller;

import com.aface.attendance.exception.GlobalExceptionHandler;
import com.aface.attendance.repository.AcademicTermRepository;
import com.aface.attendance.service.*;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class EnrollmentImportControllerTest {
    private final EnrollmentImportService importer = mock(EnrollmentImportService.class);
    private final UUID classId = UUID.randomUUID();
    private final String path = "/api/admin/academic/classes/{id}/enrollments/";
    private final org.springframework.test.web.servlet.MockMvc mvc = MockMvcBuilders.standaloneSetup(
        new UniversityController(mock(UniversityService.class), importer, mock(UniversityQueryService.class),
            mock(AcademicTermRepository.class), mock(AttendanceReconciliationService.class)))
        .setControllerAdvice(new GlobalExceptionHandler()).build();

    @Test void previewAndConfirmPreserveSelectionsAndReportCounts() throws Exception {
        var request = new EnrollmentImportService.PreviewInput(List.of("SV1", "SV2"));
        when(importer.preview(classId, request)).thenReturn(new EnrollmentImportService.Preview(List.of(
            new EnrollmentImportService.Existing("SV1", "An", "CT8", "K8", false)), List.of("SV2")));
        mvc.perform(post(path + "preview", classId).contentType(MediaType.APPLICATION_JSON)
                .content("{\"mssvs\":[\"SV1\",\"SV2\"]}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.existing[0].className").value("CT8"))
            .andExpect(jsonPath("$.data.existing[0].active").value(false))
            .andExpect(jsonPath("$.data.missing[0]").value("SV2"));

        var creating = new EnrollmentImportService.NewStudent("SV2", "Chi", null, null, null);
        var confirm = new EnrollmentImportService.ConfirmInput(List.of("SV1"), List.of(creating), "REGULAR", "pw");
        when(importer.confirm(classId, confirm)).thenReturn(Map.of("created", 2, "skipped", 0, "newProfiles", 1));
        mvc.perform(post(path + "confirm", classId).contentType(MediaType.APPLICATION_JSON).content("""
                {"mssvs":["SV1"],"newStudents":[{"mssv":"SV2","name":"Chi"}],"studyType":"REGULAR","password":"pw"}
                """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.created").value(2))
            .andExpect(jsonPath("$.data.newProfiles").value(1));
    }

    @Test void invalidEmailNeverReachesImport() throws Exception {
        mvc.perform(post(path + "confirm", classId).contentType(MediaType.APPLICATION_JSON).content("""
                {"newStudents":[{"mssv":"SV2","name":"Chi","email":"invalid"}],"password":"pw"}
                """))
            .andExpect(status().isBadRequest());
        verifyNoInteractions(importer);
    }
}
