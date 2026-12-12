package com.aface.attendance.service;

import com.aface.attendance.repository.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.io.ByteArrayOutputStream;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class StudentRosterPreviewTest {
    @Test
    void readsFourColumnsAndUsesClassSelectedOutsideWorkbook() throws Exception {
        var service = new StudentImportService(mock(CourseRepository.class), mock(CourseClassRepository.class),
                mock(EnrollmentRepository.class), mock(UniversityService.class), mock(StudentRepository.class),
                null, null, null, null, null);
        var selection = new StudentImportService.QuickImport(UUID.randomUUID(), "CS", "Tin học", "CS-01");
        try (var workbook = new XSSFWorkbook(); var bytes = new ByteArrayOutputStream()) {
            var sheet = workbook.createSheet();
            var header = sheet.createRow(0);
            var student = sheet.createRow(1);
            String[] labels = {"MSSV", "Họ tên", "Khóa", "Email"};
            String[] values = {"SV01", "An", "K24", "an@example.edu"};
            for (int i = 0; i < labels.length; i++) {
                header.createCell(i).setCellValue(labels[i]);
                student.createCell(i).setCellValue(values[i]);
            }
            workbook.write(bytes);
            var result = service.preview(new MockMultipartFile("file", bytes.toByteArray()), true, selection);
            assertEquals(1, result.getValidRows());
            var row = result.getPreview().get(0);
            assertEquals("CS-01", row.getClassName());
            assertEquals("K24", row.getCourseYear());
            assertEquals("an@example.edu", row.getEmail());
            assertTrue(row.isNewClass());
        }
    }
}
