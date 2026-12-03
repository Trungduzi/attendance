package com.aface.attendance.service;

import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import com.aface.attendance.util.QrTokenUtil;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AttendanceImagePersistenceTest {
    final UUID scheduleId = UUID.randomUUID();
    final AttendanceSessionRepository sessions = mock(AttendanceSessionRepository.class);
    final AttendanceRecordRepository records = mock(AttendanceRecordRepository.class);
    final AttendanceImageRepository images = mock(AttendanceImageRepository.class);
    final AttendanceAdjustmentRepository adjustments = mock(AttendanceAdjustmentRepository.class);
    final StudentRepository students = mock(StudentRepository.class);
    final EnrollmentRepository enrollments = mock(EnrollmentRepository.class);
    final ScheduleRepository schedules = mock(ScheduleRepository.class);
    final QrTokenUtil qr = mock(QrTokenUtil.class);
    final GpsService gps = mock(GpsService.class);
    final FaceService face = mock(FaceService.class);
    final AttendanceEventPublisher events = mock(AttendanceEventPublisher.class);
    final AttendanceReviewService reviews = mock(AttendanceReviewService.class);
    final org.springframework.transaction.PlatformTransactionManager transactions = mock(org.springframework.transaction.PlatformTransactionManager.class);
    final jakarta.persistence.EntityManager entityManager = mock(jakarta.persistence.EntityManager.class);
    final AttendanceService service = new AttendanceService(sessions, records, images, adjustments, students, enrollments, schedules, mock(RoomRepository.class), qr, gps, face, events, mock(AttendancePolicyService.class), reviews, transactions, entityManager);
    @AfterEach void clearAuth() { SecurityContextHolder.clearContext(); }

    void prepare() {
        UUID userId = UUID.randomUUID(), studentId = UUID.randomUUID(), sessionId = UUID.randomUUID(), classId = UUID.randomUUID();
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(User.builder().id(userId).role("STUDENT").build(), null, List.of()));
        when(qr.validateAndGetSessionId("qr")).thenReturn(sessionId);
        var session = AttendanceSession.builder().id(sessionId).scheduleId(scheduleId).courseClassId(classId).status("OPEN").autoCloseAt(Instant.now().plusSeconds(600)).qrTokenHash("qr").qrExpiresAt(Instant.now().plusSeconds(60)).build();
        when(sessions.findByIdForUpdate(sessionId)).thenReturn(Optional.of(session));
        when(sessions.findById(sessionId)).thenReturn(Optional.of(session));
        when(transactions.getTransaction(any())).thenAnswer(invocation -> new org.springframework.transaction.support.SimpleTransactionStatus());
        when(schedules.findById(scheduleId)).thenReturn(Optional.of(Schedule.builder().id(scheduleId).date(LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"))).build()));
        when(students.findByUserId(userId)).thenReturn(Optional.of(Student.builder().id(studentId).mssv("SV001").name("Test").build()));
        when(students.findById(studentId)).thenReturn(Optional.of(Student.builder().id(studentId).mssv("SV001").name("Test").build()));
        when(enrollments.existsByStudentIdAndCourseClassId(studentId, classId)).thenReturn(true);
        when(gps.validate(any(), any(), isNull(), any())).thenReturn(new GpsService.GpsValidationResult(0, true));
        when(face.normalizeAttendanceImage("image")).thenReturn(new byte[]{1, 2});
        when(face.livenessByBase64("image")).thenReturn(Map.of("passed", true));
    }

    @Test void successfulCheckStoresPhotoAgainstActualRecord() {
        prepare();
        when(face.verifyByBase64("image")).thenReturn(Map.of("confidence", 0.9));
        service.check(scheduleId, "qr", 10.0, 106.0, "device", false, "image");
        var record = org.mockito.ArgumentCaptor.forClass(AttendanceRecord.class);
        verify(records).save(record.capture());
        verify(images).save(argThat(image -> image.getRecordId().equals(record.getValue().getId()) && java.util.Arrays.equals(image.getImageData(), new byte[]{1, 2})));
    }

    @Test void uncertainVideoCreatesReviewWithoutMarkingPresent() {
        prepare();UUID sessionId=qr.validateAndGetSessionId("qr");
        var video=new org.springframework.mock.web.MockMultipartFile("video","capture.webm","video/webm",new byte[]{1,2});
        when(face.verifyVideo(video)).thenReturn(Map.of("passed",false,"reviewRequired",true,"confidence",.9,"image",new byte[]{3,4}));
        when(reviews.submit(eq(sessionId),any(),any(),eq(.9))).thenReturn(Map.of("status","REVIEW"));
        assertEquals("REVIEW",service.checkVideo(scheduleId,sessionId,10.,106.,"device",false,video).get("status"));
        verify(records,never()).save(any());verifyNoInteractions(images);
    }
    @Test void approvedVideoPersistsOnlyServerDerivedEvidence() {
        prepare();UUID sessionId=qr.validateAndGetSessionId("qr");
        var video=new org.springframework.mock.web.MockMultipartFile("video","capture.webm","video/webm",new byte[]{1,2});
        when(face.verifyVideo(video)).thenReturn(Map.of("passed",true,"reviewRequired",false,"confidence",.9,"image",new byte[]{5,6}));
        assertEquals("PRESENT",service.checkVideo(scheduleId,sessionId,10.,106.,"device",false,video).get("status"));
        verify(images).save(argThat(image->java.util.Arrays.equals(image.getImageData(),new byte[]{5,6})));
        verify(face,never()).normalizeAttendanceImage(any());
    }
    @Test void pendingReviewBlocksRepeatedVideoBeforeInference() {
        prepare();when(reviews.pending(any(),any())).thenReturn(true);
        var video=new org.springframework.mock.web.MockMultipartFile("video","capture.webm","video/webm",new byte[]{1,2});
        assertThrows(IllegalArgumentException.class,()->service.checkVideo(scheduleId,qr.validateAndGetSessionId("qr"),10.,106.,"device",false,video));
        verify(face,never()).verifyVideo(any());verify(records,never()).save(any());
    }

    @Test void videoInferenceRunsAfterPreflightCommitAndBeforeSessionLock() {
        prepare();UUID sessionId=qr.validateAndGetSessionId("qr");
        var video=new org.springframework.mock.web.MockMultipartFile("video",new byte[]{1,2});
        when(face.verifyVideo(video)).thenAnswer(invocation -> {
            verify(transactions).commit(any());
            verify(sessions,never()).findByIdForUpdate(any());
            return Map.of("passed",true,"reviewRequired",false,"confidence",.9,"image",new byte[]{5,6});
        });
        service.checkVideo(scheduleId,sessionId,10.,106.,"device",false,video);
        verify(sessions).findByIdForUpdate(sessionId);
        verify(transactions,times(2)).commit(any());
    }

    @Test void closingSessionDuringInferenceCannotRecordAttendance() {
        prepare();UUID sessionId=qr.validateAndGetSessionId("qr");
        var video=new org.springframework.mock.web.MockMultipartFile("video",new byte[]{1,2});
        when(face.verifyVideo(video)).thenAnswer(invocation -> {
            sessions.findById(sessionId).orElseThrow().setStatus("CLOSED");
            return Map.of("passed",true,"reviewRequired",false,"confidence",.9,"image",new byte[]{5,6});
        });
        assertThrows(IllegalArgumentException.class,()->service.checkVideo(scheduleId,sessionId,10.,106.,"device",false,video));
        verify(records,never()).save(any());verifyNoInteractions(images);
        verify(transactions).rollback(any());
    }

    @Test void changedRetryInstructionDuringInferenceRequiresNewCapture() {
        prepare();UUID sessionId=qr.validateAndGetSessionId("qr");
        var previous=AttendanceRecord.builder().status("RETRY").manualOverride(true).manualUpdatedAt(Instant.now().minusSeconds(30)).build();
        when(records.findBySessionIdAndStudentId(any(),any())).thenReturn(Optional.of(previous));
        var video=new org.springframework.mock.web.MockMultipartFile("video",new byte[]{1,2});
        when(face.verifyVideo(video)).thenAnswer(invocation -> {
            previous.setManualUpdatedAt(Instant.now());
            return Map.of("passed",true,"reviewRequired",false,"confidence",.9,"image",new byte[]{5,6});
        });
        assertThrows(IllegalArgumentException.class,()->service.checkVideo(scheduleId,sessionId,10.,106.,"device",false,video));
        verify(records,never()).save(any());verifyNoInteractions(images);
    }

    @Test void pendingReviewCreatedDuringInferenceCannotBeOverwritten() {
        prepare();UUID sessionId=qr.validateAndGetSessionId("qr");
        var video=new org.springframework.mock.web.MockMultipartFile("video",new byte[]{1,2});
        when(face.verifyVideo(video)).thenAnswer(invocation -> {
            when(reviews.pending(any(),any())).thenReturn(true);
            return Map.of("passed",true,"reviewRequired",false,"confidence",.9,"image",new byte[]{5,6});
        });
        assertThrows(IllegalArgumentException.class,()->service.checkVideo(scheduleId,sessionId,10.,106.,"device",false,video));
        verify(records,never()).save(any());verifyNoInteractions(images);
    }

    @Test void automaticScanChecksEveryFrameAndKeepsMiddleImage() {
        prepare();
        UUID sessionId = qr.validateAndGetSessionId("qr");
        var frames = List.of("image1", "image2", "image3");
        when(face.normalizeAttendanceImage("image2")).thenReturn(new byte[]{3, 4});
        when(face.verifySequence(frames)).thenReturn(Map.of("confidence", 0.9));
        service.checkScan(scheduleId, sessionId, 10.0, 106.0, "device", false, frames);
        verify(face).verifySequence(frames);
        verify(images).save(argThat(image -> java.util.Arrays.equals(image.getImageData(), new byte[]{3, 4})));
    }

    @Test void automaticScanRejectsRepeatedFramesBeforeCheckingAttendance() {
        assertThrows(IllegalArgumentException.class, () -> service.checkScan(scheduleId, UUID.randomUUID(), 10.0, 106.0, "device", false, List.of("same", "same", "same")));
        verifyNoInteractions(sessions, records, face);
    }

    @Test void automaticScanCannotSkipLiveness() {
        prepare();
        UUID sessionId = qr.validateAndGetSessionId("qr");
        when(face.normalizeAttendanceImage("image2")).thenReturn(new byte[]{3, 4});
        when(face.verifySequence(List.of("image1", "image2", "image3"))).thenThrow(new IllegalArgumentException("Liveness unavailable"));
        assertThrows(IllegalArgumentException.class, () -> service.checkScan(scheduleId, sessionId, 10.0, 106.0, "device", false, List.of("image1", "image2", "image3")));
        verify(records, never()).save(any());
        verifyNoInteractions(images);
    }

    @Test void failedFaceVerificationNeverSavesPhotoOrAttendance() {
        prepare();
        when(face.verifyByBase64("image")).thenThrow(new IllegalArgumentException("Không khớp"));
        assertThrows(IllegalArgumentException.class, () -> service.check(scheduleId, "qr", 10.0, 106.0, "device", false, "image"));
        verify(records, never()).save(any());
        verifyNoInteractions(images, events);
    }

    @Test void studentCannotOverwriteTeachersManualAbsence() {
        prepare();
        when(face.verifyByBase64("image")).thenReturn(Map.of("confidence", 0.9));
        when(records.findBySessionIdAndStudentId(any(), any())).thenReturn(Optional.of(AttendanceRecord.builder().status("ABSENT").manualOverride(true).build()));
        assertThrows(IllegalArgumentException.class, () -> service.check(scheduleId, "qr", 10.0, 106.0, "device", false, "image"));
        verify(records, never()).save(any());
        verifyNoInteractions(images, events);
    }

    @Test void rejectsQrFromAnotherScheduleBeforeSavingAnything() {
        prepare();
        var error = assertThrows(IllegalArgumentException.class, () -> service.check(UUID.randomUUID(), "qr", 10.0, 106.0, "device", false, "image"));
        assertTrue(error.getMessage().contains("không thuộc buổi học"));
        verifyNoInteractions(records, images, events);
    }

    @Test void rejectsMissingScheduleBeforeReadingQr() {
        assertThrows(IllegalArgumentException.class, () -> service.check(null, "qr", 10.0, 106.0, "device", false, "image"));
        verifyNoInteractions(qr, sessions, records);
    }

    @Test void studentCannotBypassFaceAndLivenessByOmittingPhoto() {
        prepare();
        assertThrows(IllegalArgumentException.class, () -> service.check(scheduleId, "qr", 10.0, 106.0, "device", false, null));
        verify(records, never()).save(any());
        verifyNoInteractions(images, adjustments, face, events);
    }

    @Test void retryRequiresPhotoAndNeverOverwritesWithoutOne() {
        prepare();
        var record = AttendanceRecord.builder().id(UUID.randomUUID()).status("RETRY").manualOverride(true).build();
        when(records.findBySessionIdAndStudentId(any(), any())).thenReturn(Optional.of(record));
        assertThrows(IllegalArgumentException.class, () -> service.check(scheduleId, "qr", 10.0, 106.0, "device", false, null));
        assertEquals("RETRY", record.getStatus());
        verify(records, never()).save(any());
        verifyNoInteractions(images, adjustments, events);
    }

    @Test void retryWithValidPhotoUpdatesSameRecordAndStoresHistory() {
        prepare();
        var record = AttendanceRecord.builder().id(UUID.randomUUID()).status("RETRY").manualOverride(true).build();
        when(records.findBySessionIdAndStudentId(any(), any())).thenReturn(Optional.of(record));
        when(face.verifyByBase64("image")).thenReturn(Map.of("confidence", 0.9));
        service.check(scheduleId, "qr", 10.0, 106.0, "device", false, "image");
        assertEquals("PRESENT", record.getStatus());
        assertFalse(record.getManualOverride());
        verify(images).save(argThat(image -> image.getRecordId().equals(record.getId())));
        verify(adjustments).save(argThat(a -> a.getRecordId().equals(record.getId()) && a.getPreviousStatus().equals("RETRY") && a.getNewStatus().equals("PRESENT")));
    }
}
