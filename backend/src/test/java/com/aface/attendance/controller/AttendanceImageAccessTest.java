package com.aface.attendance.controller;

import com.aface.attendance.config.RateLimitConfig;
import com.aface.attendance.entity.AttendanceImage;
import com.aface.attendance.entity.AttendanceRecord;
import com.aface.attendance.entity.AttendanceSession;
import com.aface.attendance.repository.AttendanceImageRepository;
import com.aface.attendance.repository.AttendanceRecordRepository;
import com.aface.attendance.repository.AttendanceSessionRepository;
import com.aface.attendance.service.ReportService;
import com.aface.attendance.service.TeacherAccessService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.util.Optional;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AttendanceImageAccessTest {
    private final TeacherAccessService access = mock(TeacherAccessService.class);
    private final AttendanceSessionRepository sessions = mock(AttendanceSessionRepository.class);
    private final AttendanceRecordRepository records = mock(AttendanceRecordRepository.class);
    private final AttendanceImageRepository images = mock(AttendanceImageRepository.class);
    private final ReportController controller = new ReportController(mock(ReportService.class), mock(RateLimitConfig.class), access, sessions, records, images);
    private final UUID sessionId = UUID.randomUUID(), classId = UUID.randomUUID(), recordId = UUID.randomUUID();

    @Test void refusesAnotherTeachersSessionBeforeReadingImage() {
        when(sessions.findById(sessionId)).thenReturn(Optional.of(AttendanceSession.builder().id(sessionId).courseClassId(classId).build()));
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(access).requireClass(classId);
        assertThrows(ResponseStatusException.class, () -> controller.attendanceImage(sessionId, recordId));
        verifyNoInteractions(records, images);
    }

    @Test void refusesImageFromAnotherSession() {
        when(sessions.findById(sessionId)).thenReturn(Optional.of(AttendanceSession.builder().id(sessionId).courseClassId(classId).build()));
        when(records.findById(recordId)).thenReturn(Optional.of(AttendanceRecord.builder().id(recordId).sessionId(UUID.randomUUID()).build()));
        assertEquals(404, controller.attendanceImage(sessionId, recordId).getStatusCode().value());
        verifyNoInteractions(images);
    }

    @Test void returnsOnlyTheRequestedSessionsImageWithoutCaching() {
        when(sessions.findById(sessionId)).thenReturn(Optional.of(AttendanceSession.builder().id(sessionId).courseClassId(classId).build()));
        when(records.findById(recordId)).thenReturn(Optional.of(AttendanceRecord.builder().id(recordId).sessionId(sessionId).build()));
        when(images.findById(recordId)).thenReturn(Optional.of(AttendanceImage.builder().recordId(recordId).imageData(new byte[]{1, 2}).build()));
        var response = controller.attendanceImage(sessionId, recordId);
        assertArrayEquals(new byte[]{1, 2}, response.getBody());
        assertEquals("no-store", response.getHeaders().getCacheControl());
    }
}
