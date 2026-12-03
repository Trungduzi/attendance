package com.aface.attendance.service;

import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AttendanceReviewServiceTest {
    final JdbcTemplate jdbc=mock(JdbcTemplate.class);
    final AttendanceSessionRepository sessions=mock(AttendanceSessionRepository.class);
    final AttendanceRecordRepository records=mock(AttendanceRecordRepository.class);
    final AttendanceImageRepository images=mock(AttendanceImageRepository.class);
    final TeacherAccessService access=mock(TeacherAccessService.class);
    final AttendanceAdjustmentService adjustments=mock(AttendanceAdjustmentService.class);
    final AttendanceReviewService service=new AttendanceReviewService(jdbc,sessions,mock(StudentRepository.class),records,images,access,adjustments,mock(AttendanceEventPublisher.class));
    final UUID id=UUID.randomUUID(),sessionId=UUID.randomUUID(),studentId=UUID.randomUUID(),classId=UUID.randomUUID();

    void prepare(String status) {
        when(jdbc.query(startsWith("SELECT session_id"),org.mockito.ArgumentMatchers.<RowMapper<UUID>>any(),eq(id))).thenReturn(List.of(sessionId));
        var session=AttendanceSession.builder().id(sessionId).courseClassId(classId).build();
        when(sessions.findById(sessionId)).thenReturn(Optional.of(session));
        when(sessions.findByIdForUpdate(sessionId)).thenReturn(Optional.of(session));
        when(jdbc.queryForMap(contains("FOR UPDATE"),eq(id))).thenReturn(Map.of("status",status,"student_id",studentId,"created_at",Timestamp.from(Instant.now().minusSeconds(10)),"image_data",new byte[]{1,2}));
        when(access.currentUser()).thenReturn(User.builder().id(UUID.randomUUID()).role("TEACHER").build());
        when(records.findBySessionIdAndStudentId(sessionId,studentId)).thenReturn(Optional.of(AttendanceRecord.builder().id(UUID.randomUUID()).build()));
    }

    @Test void unrelatedTeacherCannotReadEvidenceOrDecide() {
        prepare("PENDING");
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(access).requireClass(classId);
        assertThrows(ResponseStatusException.class,()->service.image(id));
        assertThrows(ResponseStatusException.class,()->service.decide(id,"APPROVE","Checked in person"));
        verify(jdbc,never()).queryForObject(startsWith("SELECT image_data"),eq(byte[].class),any());
        verifyNoInteractions(adjustments,images);
    }
    @Test void approveUsesExistingAuditedAdjustmentAndCopiesServerEvidence() {
        prepare("PENDING");service.decide(id,"APPROVE"," Checked in person ");
        verify(adjustments).adjust(sessionId,studentId,"PRESENT","Checked in person");
        verify(images).save(argThat(image->Arrays.equals(image.getImageData(),new byte[]{1,2})));
        verify(jdbc).update(startsWith("UPDATE attendance_video_reviews"),eq("APPROVED"),any(),any(),eq("Checked in person"),eq(id));
    }
    @Test void rejectRecordsAbsenceAndReason() {
        prepare("PENDING");service.decide(id,"REJECT","Student not present");
        verify(adjustments).adjust(sessionId,studentId,"ABSENT","Student not present");
    }
    @Test void decidedRequestAndMissingReasonCannotBeReused() {
        prepare("APPROVED");
        var conflict=assertThrows(ResponseStatusException.class,()->service.decide(id,"REJECT","Changed"));
        assertEquals(409,conflict.getStatusCode().value());
        assertThrows(IllegalArgumentException.class,()->service.decide(id,"APPROVE"," "));
        verifyNoInteractions(adjustments,images);
    }
    @Test void laterManualDecisionCannotBeOverwrittenByStaleReview() {
        prepare("PENDING");
        when(records.findBySessionIdAndStudentId(sessionId,studentId)).thenReturn(Optional.of(AttendanceRecord.builder().manualUpdatedAt(Instant.now()).build()));
        assertThrows(ResponseStatusException.class,()->service.decide(id,"APPROVE","Changed"));
        verifyNoInteractions(adjustments,images);
    }
}
