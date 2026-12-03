package com.aface.attendance.service;

import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AttendanceRequestServiceTest {
    @Mock JdbcTemplate jdbc;
    @Mock StudentRepository students;
    @Mock ScheduleRepository schedules;
    @Mock EnrollmentRepository enrollments;
    @Mock AttendanceSessionRepository sessions;
    @Mock AttendanceRecordRepository records;
    @Mock TeacherAccessService access;
    @Mock AttendanceAdjustmentService adjustments;
    @InjectMocks AttendanceRequestService service;
    @AfterEach void clear() { SecurityContextHolder.clearContext(); }
    @Test void studentCannotRequestForAnotherClass() {
        var user = User.builder().id(UUID.randomUUID()).username("sv").role("STUDENT").build();
        var student = Student.builder().id(UUID.randomUUID()).build(); var scheduleId = UUID.randomUUID();
        var schedule = Schedule.builder().id(scheduleId).courseClassId(UUID.randomUUID()).build();
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(user,null,List.of()));
        when(students.findByUserId(user.getId())).thenReturn(Optional.of(student)); when(schedules.findById(scheduleId)).thenReturn(Optional.of(schedule));
        assertThrows(ResponseStatusException.class, () -> service.create(scheduleId,null,"LEAVE","reason",null));
        verifyNoInteractions(jdbc);
    }
    @Test void approvingLeaveDoesNotChangeAttendance() {
        var id=UUID.randomUUID(); var classId=UUID.randomUUID(); var actor=User.builder().id(UUID.randomUUID()).build();
        when(jdbc.queryForList(anyString(),eq(id))).thenReturn(List.of(Map.of("classId",classId,"status","PENDING","type","LEAVE")));
        when(access.currentUser()).thenReturn(actor);
        service.decide(id,true,"verified",null);
        verify(access).requireClass(classId); verifyNoInteractions(adjustments);
        verify(jdbc).update(contains("UPDATE attendance_requests"),eq("APPROVED"),eq(actor.getId()),eq("verified"),eq(id));
    }
    @Test void rejectedOrAlreadyDecidedRequestCannotAdjustAttendance() {
        var id=UUID.randomUUID(); var classId=UUID.randomUUID();
        when(jdbc.queryForList(anyString(),eq(id))).thenReturn(List.of(Map.of("classId",classId,"status","APPROVED","type","APPEAL")));
        assertThrows(IllegalArgumentException.class, () -> service.decide(id,true,"reason","PRESENT"));
        verifyNoInteractions(adjustments);
    }
    @Test void approvedAppealChangesAttendanceWithAnAuditReason() {
        var id=UUID.randomUUID(); var classId=UUID.randomUUID(); var sessionId=UUID.randomUUID(); var studentId=UUID.randomUUID();
        var actor=User.builder().id(UUID.randomUUID()).build();
        when(jdbc.queryForList(anyString(),eq(id))).thenReturn(List.of(Map.of("classId",classId,"status","PENDING","type","APPEAL","sessionId",sessionId,"studentId",studentId)));
        when(access.currentUser()).thenReturn(actor);
        service.decide(id,true,"Verified", "LATE");
        verify(adjustments).adjust(eq(sessionId),eq(studentId),eq("LATE"),contains("Verified"));
    }
    @Test void teacherWithoutClassAccessCannotDecide() {
        var id=UUID.randomUUID(); var classId=UUID.randomUUID();
        when(jdbc.queryForList(anyString(),eq(id))).thenReturn(List.of(Map.of("classId",classId,"status","PENDING","type","LEAVE")));
        doThrow(new ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN)).when(access).requireClass(classId);
        assertThrows(ResponseStatusException.class, () -> service.decide(id,true,"reason",null));
        verifyNoInteractions(adjustments); verify(jdbc, never()).update(anyString(), any(Object[].class));
    }
}
