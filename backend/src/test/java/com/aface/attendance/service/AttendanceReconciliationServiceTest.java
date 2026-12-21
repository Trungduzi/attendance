package com.aface.attendance.service;

import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import java.time.*;
import java.util.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import static org.junit.jupiter.api.Assertions.*;

@ExtendWith(MockitoExtension.class)
class AttendanceReconciliationServiceTest {
    @Mock ScheduleRepository schedules;
    @Mock AttendanceSessionRepository sessions;
    @Mock AttendanceRecordRepository records;
    @Mock AttendanceAdjustmentRepository adjustments;
    @Mock StudentRepository students;
    @Mock EnrollmentRepository enrollments;
    @Mock TeacherAccessService access;
    @Mock AttendanceSessionAuditService audit;
    @InjectMocks AttendanceReconciliationService service;
    final UUID classId=UUID.randomUUID(),scheduleId=UUID.randomUUID(),studentId=UUID.randomUUID();
    final Schedule schedule=Schedule.builder().id(scheduleId).courseClassId(classId).date(LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")).minusDays(2)).build();
    AttendanceReconciliationService.Input input(List<AttendanceReconciliationService.Entry> entries) { return new AttendanceReconciliationService.Input("Verified paper register",entries); }
    AttendanceReconciliationService.Entry entry(String status) { return new AttendanceReconciliationService.Entry("SV01",status); }
    void setup() {when(schedules.findByIdForUpdate(scheduleId)).thenReturn(Optional.of(schedule));}
    void student() {
        when(access.currentUser()).thenReturn(User.builder().id(UUID.randomUUID()).role("ADMIN").build());
        when(students.findByMssv("SV01")).thenReturn(Optional.of(Student.builder().id(studentId).mssv("SV01").build()));
        when(enrollments.existsById(new EnrollmentId(studentId,classId))).thenReturn(true);
    }
    @Test void missingReasonIsRejectedBeforeWriting() {
        assertThrows(IllegalArgumentException.class,()->service.reconcile(classId,scheduleId,new AttendanceReconciliationService.Input("",List.of(entry("PRESENT")))));
        verifyNoInteractions(schedules,sessions,records);
    }
    @Test void todayAndFutureLessonsCannotBeBackfilled() {
        setup();schedule.setDate(LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")));
        assertThrows(IllegalArgumentException.class,()->service.reconcile(classId,scheduleId,input(List.of(entry("PRESENT")))));
        verifyNoInteractions(sessions,records);
    }
    @Test void existingSessionCannotBeDuplicated() {
        setup();when(sessions.findByScheduleIdOrderByStartedAtDesc(scheduleId)).thenReturn(List.of(new AttendanceSession()));
        assertThrows(IllegalArgumentException.class,()->service.reconcile(classId,scheduleId,input(List.of(entry("PRESENT")))));
        verifyNoInteractions(records,students);
    }
    @Test void duplicateStudentInTwoStatusesRejectsEntireSheet() {
        setup();student();
        assertThrows(IllegalArgumentException.class,()->service.reconcile(classId,scheduleId,input(List.of(entry("PRESENT"),entry("ABSENT")))));
        verify(sessions,never()).saveAndFlush(any());verifyNoInteractions(records);
    }
    @Test void recordsOnlyExplicitlyVerifiedStudentsAndWritesAuditWithoutInventingCheckInTime() {
        setup();student();UUID id=service.reconcile(classId,scheduleId,input(List.of(entry("PRESENT"))));
        verify(sessions).saveAndFlush(argThat(s->s.getId().equals(id)&&s.isRosterFrozen()&&"CLOSED".equals(s.getStatus())));
        verify(records).saveAllAndFlush(argThat(rs->{var r=rs.iterator().next();return r.getStudentId().equals(studentId)&&r.getCheckedInAt()==null&&Boolean.TRUE.equals(r.getManualOverride())&&r.getManualUpdatedBy()!=null;}));
        verify(adjustments).saveAll(argThat(as->as.iterator().next().getId()!=null));
        verify(audit).record(argThat(s -> s.getId().equals(id)), eq("RECONCILED"), any(User.class), any(Instant.class));
        verify(enrollments,never()).findByCourseClassId(any());
    }
}
