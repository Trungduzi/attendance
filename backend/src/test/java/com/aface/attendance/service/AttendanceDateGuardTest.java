package com.aface.attendance.service;

import com.aface.attendance.entity.AttendanceSession;
import com.aface.attendance.entity.Schedule;
import com.aface.attendance.repository.*;
import com.aface.attendance.util.QrTokenUtil;
import org.junit.jupiter.api.Test;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Optional;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AttendanceDateGuardTest {
    @Test void studentCannotUseValidQrForOldSession() {
        var sessions = mock(AttendanceSessionRepository.class);
        var records = mock(AttendanceRecordRepository.class);
        var schedules = mock(ScheduleRepository.class);
        var qr = mock(QrTokenUtil.class);
        var id = UUID.randomUUID();
        var scheduleId = UUID.randomUUID();
        when(qr.validateAndGetSessionId("valid")).thenReturn(id);
        when(sessions.findByIdForUpdate(id)).thenReturn(Optional.of(AttendanceSession.builder().id(id).scheduleId(scheduleId).status("OPEN").build()));
        when(schedules.findById(scheduleId)).thenReturn(Optional.of(Schedule.builder().id(scheduleId)
                .date(LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")).minusDays(13)).build()));
        var service = new AttendanceService(sessions, records, mock(AttendanceImageRepository.class), mock(AttendanceAdjustmentRepository.class), mock(StudentRepository.class), mock(EnrollmentRepository.class),
                schedules, mock(RoomRepository.class), qr, mock(GpsService.class), mock(FaceService.class), mock(AttendanceEventPublisher.class), new AttendancePolicyService(mock(AttendanceSettingsRepository.class), mock(AttendanceSessionRepository.class)), mock(AttendanceReviewService.class), mock(org.springframework.transaction.PlatformTransactionManager.class), mock(jakarta.persistence.EntityManager.class));
        assertThrows(IllegalArgumentException.class, () -> service.check(scheduleId, "valid", 10.0, 106.0, "device", false, null));
        verifyNoInteractions(records);
    }
}
