package com.aface.attendance.service;

import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import java.time.*;
import java.util.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import static org.junit.jupiter.api.Assertions.*;

@ExtendWith(MockitoExtension.class)
class UniversityServiceTest {
    @Mock AcademicTermRepository terms;
    @Mock CourseClassRepository classes;
    @Mock CourseRepository courses;
    @Mock TeacherRepository teachers;
    @Mock StudentRepository students;
    @Mock EnrollmentRepository enrollments;
    @Mock AttendanceSessionRepository sessions;
    @Mock ScheduleRepository schedules;
    @Mock TeacherAccessService access;
    @Mock NamedParameterJdbcTemplate jdbc;
    @InjectMocks UniversityService service;
    final UUID classId=UUID.randomUUID(),termId=UUID.randomUUID(),studentId=UUID.randomUUID();
    final AcademicTerm term=AcademicTerm.builder().id(termId).academicYear("2026-2027").name("HK1").startDate(LocalDate.of(2026,8,1)).endDate(LocalDate.of(2026,12,31)).build();
    final CourseClass cc=CourseClass.builder().id(classId).termId(termId).code("AT101-01").capacity(1).build();

    void mutableClass() {
        when(classes.findById(classId)).thenReturn(Optional.of(cc));
        when(terms.findByIdForUpdate(termId)).thenReturn(Optional.of(term));
        lenient().when(classes.findByIdForUpdate(classId)).thenReturn(Optional.of(cc));
    }
    void student() { when(students.findByMssv("SV01")).thenReturn(Optional.of(Student.builder().id(studentId).mssv("SV01").build())); }
    void actor() { when(access.currentUser()).thenReturn(User.builder().id(UUID.randomUUID()).role("ADMIN").build()); }

    @Test void rejectsInvalidOrExcessivelyLongTermDates() {
        assertThrows(IllegalArgumentException.class,()->UniversityService.validateDates(null,LocalDate.now()));
        assertThrows(IllegalArgumentException.class,()->UniversityService.validateDates(LocalDate.now(),LocalDate.now().minusDays(1)));
        assertThrows(IllegalArgumentException.class,()->UniversityService.validateDates(LocalDate.now(),LocalDate.now().plusYears(3)));
    }
    @Test void closedTermCannotReceiveEnrollments() {
        mutableClass(); term.setClosed(true);
        assertThrows(IllegalArgumentException.class,()->service.enroll(classId,new UniversityService.EnrollmentInput(List.of("SV01"),"REGULAR")));
        verifyNoInteractions(enrollments,students);
    }
    @Test void rejectsRosterChangesWhileAttendanceIsOpen() {
        mutableClass(); when(sessions.findByCourseClassId(classId)).thenReturn(List.of(AttendanceSession.builder().status("OPEN").build()));
        assertThrows(IllegalArgumentException.class,()->service.enroll(classId,new UniversityService.EnrollmentInput(List.of("SV01"),"REGULAR")));
        verifyNoInteractions(enrollments,students);
    }
    @Test void capacityIsCheckedBeforeSavingAnyEnrollment() {
        mutableClass(); student(); when(enrollments.findByCourseClassId(classId)).thenReturn(List.of(Enrollment.builder().studentId(UUID.randomUUID()).build()));
        assertThrows(IllegalArgumentException.class,()->service.enroll(classId,new UniversityService.EnrollmentInput(List.of("SV01"),"RETAKE")));
        verify(enrollments,never()).saveAll(any()); verifyNoInteractions(jdbc);
    }
    @Test void retakeUsesSameStudentAndDifferentOfferingWithoutCreatingStudent() {
        mutableClass(); student(); actor();
        var result=service.enroll(classId,new UniversityService.EnrollmentInput(List.of("SV01"," SV01 "),"RETAKE"));
        assertEquals(1,result.get("created"));
        verify(enrollments).saveAll(argThat(rows->{var e=rows.iterator().next();return e.getStudentId().equals(studentId)&&e.getCourseClassId().equals(classId)&&e.getStudyType().equals("RETAKE");}));
        verify(students,never()).save(any());
    }
    @Test void duplicateEnrollmentIsIdempotentAndDoesNotRewriteStudyType() {
        mutableClass(); student();
        var e=Enrollment.builder().studentId(studentId).courseClassId(classId).studyType("REGULAR").build();
        when(enrollments.findById(new EnrollmentId(studentId,classId))).thenReturn(Optional.of(e));
        var result=service.enroll(classId,new UniversityService.EnrollmentInput(List.of("SV01"),"RETAKE"));
        assertEquals(0,result.get("created"));assertEquals(1,result.get("skipped"));assertEquals("REGULAR",e.getStudyType());
    }
    @Test void withdrawalPreservesEnrollmentAndRequiresReason() {
        mutableClass();
        assertThrows(IllegalArgumentException.class,()->service.withdraw(classId,studentId,"  "));
        var e=Enrollment.builder().studentId(studentId).courseClassId(classId).build();
        when(enrollments.findById(new EnrollmentId(studentId,classId))).thenReturn(Optional.of(e));
        when(students.findById(studentId)).thenReturn(Optional.of(Student.builder().mssv("SV01").build()));actor();
        service.withdraw(classId,studentId,"Chuyen lop");
        assertEquals("WITHDRAWN",e.getStatus());assertNotNull(e.getWithdrawnAt());
        verify(enrollments).save(e);verify(enrollments,never()).delete(any());
    }
    @Test void withdrawnEnrollmentCanBeReactivatedWithoutDeletingHistory() {
        mutableClass();student();actor();
        var e=Enrollment.builder().studentId(studentId).courseClassId(classId).status("WITHDRAWN").withdrawnAt(Instant.now()).withdrawalReason("Old reason").build();
        when(enrollments.findById(new EnrollmentId(studentId,classId))).thenReturn(Optional.of(e));
        service.enroll(classId,new UniversityService.EnrollmentInput(List.of("SV01"),"IMPROVEMENT"));
        assertEquals("ACTIVE",e.getStatus());assertEquals("IMPROVEMENT",e.getStudyType());assertNull(e.getWithdrawnAt());
    }
    @Test void lessonDateMustBelongToSelectedTerm() {
        when(terms.findByIdForUpdate(termId)).thenReturn(Optional.of(term));
        assertThrows(IllegalArgumentException.class,()->service.requireScheduleTerm(termId,LocalDate.of(2027,1,1)));
        assertDoesNotThrow(()->service.requireScheduleTerm(termId,term.getStartDate()));
        assertDoesNotThrow(()->service.requireScheduleTerm(termId,term.getEndDate()));
    }
    @Test void sameCodeInSameTermIsRejected() {
        when(terms.findByIdForUpdate(termId)).thenReturn(Optional.of(term));
        when(classes.findByCodeAndTermId(cc.getCode(),termId)).thenReturn(Optional.of(cc));
        assertThrows(IllegalArgumentException.class,()->service.saveClass(null,new UniversityService.ClassInput(termId,cc.getCode(),"AT101","Course",null,50,20,false)));
        verify(classes,never()).saveAndFlush(any());
    }
    @Test void autoOpeningSkipsArchivedAndClosedTerms() {
        mutableClass();term.setClosed(true);assertFalse(service.canAutoOpen(classId));
        term.setClosed(false);cc.setArchived(true);assertFalse(service.canAutoOpen(classId));
    }
}
