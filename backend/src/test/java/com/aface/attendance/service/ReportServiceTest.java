package com.aface.attendance.service;

import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayInputStream;
import java.time.Instant;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ReportServiceTest {
    @Mock AttendanceRecordRepository recordRepo;
    @Mock AttendanceImageRepository imageRepo;
    @Mock AttendanceSessionRepository sessionRepo;
    @Mock StudentRepository studentRepo;
    @Mock ScheduleRepository scheduleRepo;
    @Mock RoomRepository roomRepo;
    @Mock EnrollmentRepository enrollmentRepo;
    @Mock CourseClassRepository classRepo;
    @Mock CourseRepository courseRepo;
    @Mock TeacherAccessService access;
    @InjectMocks ReportService service;
    final UUID classId = UUID.randomUUID();
    final UUID sessionId = UUID.randomUUID();
    final UUID scheduleId = UUID.randomUUID();
    final Student student = Student.builder().id(UUID.randomUUID()).mssv("SV001").name("Nguyễn An").className("CNTT").build();
    final AttendanceSession session = AttendanceSession.builder().id(sessionId).scheduleId(scheduleId).courseClassId(classId).status("OPEN").build();

    void stubSession() {
        when(sessionRepo.findById(sessionId)).thenReturn(Optional.of(session));
    }

    @Test void openReportIncludesUnmarkedStudentsWithNoFabricatedMeasurements() {
        stubSession();
        when(enrollmentRepo.findByCourseClassId(classId)).thenReturn(List.of(Enrollment.builder().studentId(student.getId()).courseClassId(classId).build()));
        when(studentRepo.findAllById(any())).thenReturn(List.of(student));
        var rows = service.getRecords(sessionId);
        assertEquals(1, rows.size());
        assertEquals("Nguyễn An", rows.getFirst().get("name"));
        assertEquals("PENDING", rows.getFirst().get("status"));
        assertNull(rows.getFirst().get("createdAt"));
        assertNull(rows.getFirst().get("distanceM"));
        assertNull(rows.getFirst().get("faceConfidence"));
    }

    @Test void reopenedReportUsesOriginalRosterAfterEnrollmentChanges() {
        stubSession(); session.setRosterFrozen(true);
        when(recordRepo.findBySessionId(sessionId)).thenReturn(List.of(AttendanceRecord.builder().id(UUID.randomUUID()).studentId(student.getId()).sessionId(sessionId).status("ABSENT").build()));
        when(studentRepo.findAllById(any())).thenReturn(List.of(student));
        var rows=service.getRecords(sessionId);
        assertEquals(1,rows.size()); assertEquals("PENDING",rows.getFirst().get("status"));
        verifyNoInteractions(enrollmentRepo);
    }

    @Test void closedReportUsesSavedRosterAndDoesNotInventCheckInTimesForAbsences() {
        stubSession();
        session.setStatus("CLOSED");
        when(recordRepo.findBySessionId(sessionId)).thenReturn(List.of(AttendanceRecord.builder().id(UUID.randomUUID()).studentId(student.getId()).sessionId(sessionId).status("ABSENT").createdAt(Instant.now()).build()));
        when(studentRepo.findAllById(any())).thenReturn(List.of(student));
        var row = service.getRecords(sessionId).getFirst();
        assertEquals("ABSENT", row.get("status"));
        assertNull(row.get("createdAt"));
        verifyNoInteractions(enrollmentRepo);
    }

    @Test void exportKeepsUnknownValuesBlankAndIncludesClassContext() throws Exception {
        stubSession();
        session.setStatus("CLOSED");
        when(recordRepo.findBySessionId(sessionId)).thenReturn(List.of(AttendanceRecord.builder().id(UUID.randomUUID()).studentId(student.getId()).sessionId(sessionId).status("ABSENT").build()));
        when(studentRepo.findAllById(any())).thenReturn(List.of(student));
        when(scheduleRepo.findById(scheduleId)).thenReturn(Optional.of(Schedule.builder().id(scheduleId).startTiet(1).endTiet(3).build()));
        UUID courseId = UUID.randomUUID();
        when(classRepo.findById(classId)).thenReturn(Optional.of(CourseClass.builder().id(classId).courseId(courseId).code("CNTT01").build()));
        try (var workbook = new XSSFWorkbook(new ByteArrayInputStream(service.exportExcel(sessionId)))) {
            var sheet = workbook.getSheetAt(0);
            assertTrue(sheet.getRow(0).getCell(0).getStringCellValue().contains("CNTT01"));
            var row = sheet.getRow(6);
            assertEquals("Vắng", row.getCell(3).getStringCellValue());
            assertEquals(CellType.BLANK, row.getCell(5).getCellType());
            assertEquals(CellType.BLANK, row.getCell(6).getCellType());
            assertEquals("", row.getCell(10).getStringCellValue());
        }
    }

    @Test void reportsAndExportRejectAnotherTeachersClass() {
        stubSession();
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(access).requireClass(classId);
        assertThrows(ResponseStatusException.class, () -> service.getRecords(sessionId));
        assertThrows(ResponseStatusException.class, () -> service.exportExcel(sessionId));
        verifyNoInteractions(recordRepo, studentRepo);
    }
}
