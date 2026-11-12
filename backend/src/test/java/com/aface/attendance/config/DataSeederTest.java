package com.aface.attendance.config;

import com.aface.attendance.entity.Student;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.StudentRepository;
import com.aface.attendance.repository.TeacherRepository;
import com.aface.attendance.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DataSeederTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private StudentRepository studentRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private TeacherRepository teacherRepository;

    @InjectMocks
    private DataSeeder dataSeeder;

    @Test
    void seedsStudentRowForSeedStudentAccount() {
        when(userRepository.findByUsername(anyString())).thenReturn(Optional.empty());
        when(passwordEncoder.encode(anyString())).thenReturn("hash");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(studentRepository.findByMssv(anyString())).thenReturn(Optional.empty());

        dataSeeder.run(null);

        ArgumentCaptor<Student> captor = ArgumentCaptor.forClass(Student.class);
        verify(studentRepository).save(captor.capture());
        Student student = captor.getValue();
        assertEquals("SV001", student.getMssv());
        assertNotNull(student.getUserId());
    }

    @Test
    void linksExistingStudentToSeedUserWhenMissingUserId() {
        UUID userId = UUID.randomUUID();
        User sv001 = User.builder().id(userId).username("sv001").role("STUDENT").build();
        when(userRepository.findByUsername(anyString())).thenReturn(Optional.empty());
        when(userRepository.findByUsername("sv001")).thenReturn(Optional.of(sv001));
        when(passwordEncoder.encode(anyString())).thenReturn("hash");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        Student existing = Student.builder().id(UUID.randomUUID()).mssv("SV001").name("Sinh viên mẫu").build();
        when(studentRepository.findByMssv(anyString())).thenReturn(Optional.empty());
        when(studentRepository.findByMssv("SV001")).thenReturn(Optional.of(existing));

        dataSeeder.run(null);

        ArgumentCaptor<Student> captor = ArgumentCaptor.forClass(Student.class);
        verify(studentRepository).save(captor.capture());
        assertEquals(userId, captor.getValue().getUserId());
    }
}
