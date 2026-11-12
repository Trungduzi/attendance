package com.aface.attendance.service;

import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class TeacherStudentAttendanceServiceTest {
    final TeacherAccessService access = mock(TeacherAccessService.class);
    final CourseClassRepository classes = mock(CourseClassRepository.class);
    final CourseRepository courses = mock(CourseRepository.class);
    final ScheduleRepository schedules = mock(ScheduleRepository.class);
    final AttendanceSessionRepository sessions = mock(AttendanceSessionRepository.class);
    final AttendanceRecordRepository records = mock(AttendanceRecordRepository.class);
    final EnrollmentRepository enrollments = mock(EnrollmentRepository.class);
    final StudentRepository students = mock(StudentRepository.class);
    final FaceReferenceImageRepository images = mock(FaceReferenceImageRepository.class);
    final TeacherStudentAttendanceService service = new TeacherStudentAttendanceService(access, classes, courses, schedules, sessions, records, enrollments, students, images);
    final UUID classId = UUID.randomUUID(), studentId = UUID.randomUUID();

    @Test void countsOnlyRecordedAbsenceInSelectedSessionsAndPreservesTeacherReason() {
        UUID day1 = UUID.randomUUID(), day2 = UUID.randomUUID(), day3 = UUID.randomUUID(), oldSession = UUID.randomUUID(), currentSession = UUID.randomUUID(), manualSession = UUID.randomUUID(), pendingSession = UUID.randomUUID();
        var lessons = List.of(Schedule.builder().id(day1).date(LocalDate.of(2026, 11, 2)).startTiet(1).endTiet(3).build(),
                Schedule.builder().id(day2).date(LocalDate.of(2026, 11, 4)).startTiet(1).endTiet(3).build(),
                Schedule.builder().id(day3).date(LocalDate.of(2026, 11, 6)).startTiet(1).endTiet(3).build());
        when(enrollments.existsByStudentIdAndCourseClassId(studentId, classId)).thenReturn(true);
        when(students.findById(studentId)).thenReturn(Optional.of(Student.builder().id(studentId).mssv("SV001").name("An").build()));
        when(classes.findById(classId)).thenReturn(Optional.of(CourseClass.builder().id(classId).courseId(UUID.randomUUID()).code("L01").build()));
        when(schedules.findByCourseClassId(classId)).thenReturn(lessons);
        when(sessions.findByCourseClassId(classId)).thenReturn(List.of(
                AttendanceSession.builder().id(oldSession).scheduleId(day1).status("CLOSED").startedAt(Instant.parse("2026-11-02T01:00:00Z")).build(),
                AttendanceSession.builder().id(currentSession).scheduleId(day1).status("CLOSED").startedAt(Instant.parse("2026-11-02T02:00:00Z")).build(),
                AttendanceSession.builder().id(manualSession).scheduleId(day2).status("OPEN").startedAt(Instant.now()).build(),
                AttendanceSession.builder().id(pendingSession).scheduleId(day3).status("OPEN").startedAt(Instant.now()).build()));
        when(records.findBySessionIdInAndStatus(anyCollection(), eq("ABSENT"))).thenReturn(List.of(
                AttendanceRecord.builder().studentId(studentId).sessionId(currentSession).status("ABSENT").manualOverride(false).build(),
                AttendanceRecord.builder().studentId(studentId).sessionId(manualSession).status("ABSENT").manualOverride(true).manualReason("Giảng viên xác minh").build(),
                AttendanceRecord.builder().studentId(studentId).sessionId(pendingSession).status("ABSENT").manualOverride(false).build()));
        var result = service.detail(classId, studentId);
        assertEquals(2, result.get("absenceCount"));
        assertEquals(3, result.get("totalLessons"));
        var absenceList = (List<?>) result.get("absences");
        assertEquals("Giảng viên xác minh", ((Map<?, ?>) absenceList.getFirst()).get("reason"));
        assertNull(((Map<?, ?>) absenceList.getLast()).get("reason"));
        verify(records).findBySessionIdInAndStatus(argThat(ids -> ids.contains(currentSession) && !ids.contains(oldSession)), eq("ABSENT"));
    }

    @Test void deniesOtherTeacherBeforeAccessingStudentDataOrImage() {
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(access).requireClass(classId);
        assertThrows(ResponseStatusException.class, () -> service.detail(classId, studentId));
        assertThrows(ResponseStatusException.class, () -> service.image(classId, studentId));
        verifyNoInteractions(students, enrollments, records, images);
    }

    @Test void deniesStudentOutsideClassEvenIfTeacherOwnsClass() {
        assertThrows(IllegalArgumentException.class, () -> service.image(classId, studentId));
        verifyNoInteractions(images);
    }
}
