package com.aface.attendance.config;

import com.aface.attendance.entity.Teacher;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.StudentRepository;
import com.aface.attendance.repository.TeacherRepository;
import com.aface.attendance.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class DataSeederTeacherTest {
    private final UserRepository users = mock(UserRepository.class);
    private final TeacherRepository teachers = mock(TeacherRepository.class);
    private final User teacherUser = User.builder().id(UUID.randomUUID()).username("teacher01").role("TEACHER").build();
    private final DataSeeder seeder = new DataSeeder(users, mock(StudentRepository.class), teachers, mock(PasswordEncoder.class));

    @BeforeEach void setUp() {
        when(users.findByUsername(anyString())).thenAnswer(invocation -> Optional.of(
                User.builder().id(UUID.randomUUID()).username(invocation.getArgument(0)).build()));
        when(users.findByUsername("teacher01")).thenReturn(Optional.of(teacherUser));
    }

    @Test void createsMissingTeacherProfileForExistingSampleLogin() {
        seeder.run(null);
        verify(teachers).save(argThat(t -> teacherUser.getId().equals(t.getUserId())
                && "teacher01".equals(t.getCode()) && t.getName() != null));
    }

    @Test void repeatedStartupDoesNotCreateDuplicateProfile() {
        when(teachers.save(any(Teacher.class))).thenAnswer(invocation -> {
            Teacher saved = invocation.getArgument(0);
            when(teachers.findByUserId(teacherUser.getId())).thenReturn(Optional.of(saved));
            return saved;
        });
        seeder.run(null);
        seeder.run(null);
        verify(teachers, times(1)).save(any());
    }

    @Test void linksUnassignedProfileWithoutOverwritingItsDetails() {
        Teacher profile = Teacher.builder().code("teacher01").name("Existing name").build();
        when(teachers.findByCode("teacher01")).thenReturn(Optional.of(profile));
        seeder.run(null);
        assertEquals(teacherUser.getId(), profile.getUserId());
        assertEquals("Existing name", profile.getName());
        verify(teachers).save(profile);
    }

    @Test void doesNotReassignAnotherUsersProfile() {
        UUID owner = UUID.randomUUID();
        Teacher profile = Teacher.builder().code("teacher01").userId(owner).build();
        when(teachers.findByCode("teacher01")).thenReturn(Optional.of(profile));
        seeder.run(null);
        assertEquals(owner, profile.getUserId());
        verify(teachers, never()).save(any());
    }

    @Test void doesNotCreateProfileWithAnAlreadyUsedEmail() {
        when(teachers.findByEmail("teacher01@aface.local")).thenReturn(Optional.of(new Teacher()));
        seeder.run(null);
        verify(teachers, never()).save(any());
    }

    @Test void doesNotLinkSampleUsernameWithADifferentRole() {
        teacherUser.setRole("STUDENT");
        seeder.run(null);
        verifyNoInteractions(teachers);
    }
}
