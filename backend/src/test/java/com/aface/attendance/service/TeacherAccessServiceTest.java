package com.aface.attendance.service;

import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TeacherAccessServiceTest {
    @Mock TeacherRepository teacherRepo;
    @Mock CourseClassRepository classRepo;
    @InjectMocks TeacherAccessService access;

    @AfterEach void clearAuth() { SecurityContextHolder.clearContext(); }

    User login(String role) {
        var user = User.builder().id(UUID.randomUUID()).username("teacher01").role(role).build();
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(user, null, List.of()));
        return user;
    }

    @Test void unlinkedTeacherNeverFallsBackToFirstTeacher() {
        login("TEACHER");
        var error = assertThrows(ResponseStatusException.class, access::classIds);
        assertEquals(403, error.getStatusCode().value());
        verifyNoInteractions(classRepo);
        verify(teacherRepo, never()).findAll();
    }

    @Test void teacherSeesOnlyAssignedClasses() {
        var user = login("TEACHER");
        var teacher = Teacher.builder().id(UUID.randomUUID()).userId(user.getId()).build();
        var own = CourseClass.builder().id(UUID.randomUUID()).teacherId(teacher.getId()).build();
        var other = CourseClass.builder().id(UUID.randomUUID()).teacherId(UUID.randomUUID()).build();
        when(teacherRepo.findByUserId(user.getId())).thenReturn(Optional.of(teacher));
        when(classRepo.findAll()).thenReturn(List.of(own, other));
        assertEquals(Set.of(own.getId()), access.classIds());
        assertThrows(ResponseStatusException.class, () -> access.requireClass(other.getId()));
    }

    @Test void adminCanReadReportsAcrossClasses() {
        login("ADMIN");
        var courseClass = CourseClass.builder().id(UUID.randomUUID()).build();
        when(classRepo.findAll()).thenReturn(List.of(courseClass));
        assertDoesNotThrow(() -> access.requireClass(courseClass.getId()));
        verifyNoInteractions(teacherRepo);
    }

    @Test void studentCannotAccessTeacherRecords() {
        login("STUDENT");
        assertThrows(ResponseStatusException.class, access::classIds);
    }
}
