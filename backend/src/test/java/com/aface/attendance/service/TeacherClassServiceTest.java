package com.aface.attendance.service;

import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class TeacherClassServiceTest {
    final TeacherAccessService access = mock(TeacherAccessService.class);
    final CourseClassRepository classes = mock(CourseClassRepository.class);
    final CourseRepository courses = mock(CourseRepository.class);
    final ScheduleRepository schedules = mock(ScheduleRepository.class);
    final EnrollmentRepository enrollments = mock(EnrollmentRepository.class);
    final StudentRepository students = mock(StudentRepository.class);
    final ScheduleService scheduleService = mock(ScheduleService.class);
    final TeacherStudentAttendanceService studentAttendance = mock(TeacherStudentAttendanceService.class);
    final TeacherClassService service = new TeacherClassService(access, classes, courses, schedules, enrollments, students, scheduleService, studentAttendance, mock(AcademicTermRepository.class));
    final LocalDate today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));

    @Test void classifiesBasedOnFirstAndLastScheduledDay() {
        UUID active = UUID.randomUUID(), completed = UUID.randomUUID(), upcoming = UUID.randomUUID(), none = UUID.randomUUID();
        var ids = Set.of(active, completed, upcoming, none);
        when(access.classIds()).thenReturn(ids);
        when(classes.findAllById(ids)).thenReturn(List.of(
                CourseClass.builder().id(active).courseId(UUID.randomUUID()).code("A").build(),
                CourseClass.builder().id(completed).courseId(UUID.randomUUID()).code("B").build(),
                CourseClass.builder().id(upcoming).courseId(UUID.randomUUID()).code("C").build(),
                CourseClass.builder().id(none).courseId(UUID.randomUUID()).code("D").build()));
        when(schedules.findAll()).thenReturn(List.of(
                Schedule.builder().courseClassId(active).date(today.minusDays(3)).build(),
                Schedule.builder().courseClassId(active).date(today).build(),
                Schedule.builder().courseClassId(completed).date(today.minusDays(1)).build(),
                Schedule.builder().courseClassId(upcoming).date(today.plusDays(1)).build()));
        var result = service.list();
        assertEquals(List.of("ACTIVE", "COMPLETED", "UPCOMING", "NO_SCHEDULE"), result.stream().map(row -> row.get("state")).toList());
    }

    @Test void detailDeniesClassesNotAssignedBeforeReadingRoster() {
        UUID id = UUID.randomUUID();
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(access).requireClass(id);
        assertThrows(ResponseStatusException.class, () -> service.detail(id));
        verifyNoInteractions(classes, students, enrollments, schedules, scheduleService);
    }

    @Test void detailOnlyReturnsLessonsForRequestedClass() {
        UUID id = UUID.randomUUID(), another = UUID.randomUUID();
        when(classes.findById(id)).thenReturn(Optional.of(CourseClass.builder().id(id).courseId(UUID.randomUUID()).code("A").build()));
        when(scheduleService.getTeacherSchedules(null)).thenReturn(List.of(Map.of("courseClassId", id.toString(), "date", "2026-11-12", "startTiet", 1), Map.of("courseClassId", another.toString(), "date", "2026-11-12", "startTiet", 4)));
        var result = service.detail(id);
        assertEquals(1, ((List<?>) result.get("schedules")).size());
        verify(access).requireClass(id);
    }
}
