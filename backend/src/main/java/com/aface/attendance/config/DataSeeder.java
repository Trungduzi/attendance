package com.aface.attendance.config;

import com.aface.attendance.entity.Student;
import com.aface.attendance.entity.Teacher;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.StudentRepository;
import com.aface.attendance.repository.TeacherRepository;
import com.aface.attendance.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
@RequiredArgsConstructor
@Slf4j
public class DataSeeder implements ApplicationRunner {

    private final UserRepository userRepository;
    private final StudentRepository studentRepository;
    private final TeacherRepository teacherRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(ApplicationArguments args) {
        seedUser("admin", "123456", "ADMIN", "admin@aface.local");
        User teacher01 = seedUser("teacher01", "123456", "TEACHER", "teacher01@aface.local");
        seedTeacher(teacher01);
        User sv001 = seedUser("sv001", "123456", "STUDENT", "sv001@aface.local");
        seedStudent(sv001, "SV001", "Sinh viên mẫu", "CNTT01", "2023", "sv001@aface.local");
    }

    private User seedUser(String username, String password, String role, String email) {
        User existing = userRepository.findByUsername(username).orElse(null);
        if (existing != null) return existing;
        User u = User.builder()
                .id(UUID.randomUUID())
                .username(username)
                .passwordHash(passwordEncoder.encode(password))
                .role(role)
                .email(email)
                .enabled(true)
                .build();
        userRepository.save(u);
        log.info("Seeded user {} / {}", username, role);
        return u;
    }

    private void seedTeacher(User user) {
        if (user == null || Boolean.FALSE.equals(user.getEnabled()) || !"TEACHER".equals(user.getRole())
                || teacherRepository.findByUserId(user.getId()).isPresent()) return;
        Teacher existing = teacherRepository.findByCode(user.getUsername()).orElse(null);
        if (existing != null) {
            if (existing.getUserId() == null) {
                existing.setUserId(user.getId());
                teacherRepository.save(existing);
            }
            return;
        }
        // Never claim another lecturer's profile just because the email matches.
        if (teacherRepository.findByEmail("teacher01@aface.local").isPresent()) {
            log.warn("Cannot seed teacher01: sample email already belongs to another teacher");
            return;
        }
        teacherRepository.save(Teacher.builder()
                .id(UUID.randomUUID()).userId(user.getId()).code(user.getUsername())
                .name("Giảng viên mẫu").email("teacher01@aface.local").build());
        log.info("Seeded teacher profile linked to user {}", user.getUsername());
    }

    private void seedStudent(User user, String mssv, String name, String className, String courseYear, String email) {
        if (user == null) return;
        Student existing = studentRepository.findByMssv(mssv).orElse(null);
        if (existing != null) {
            if (existing.getUserId() == null) {
                existing.setUserId(user.getId());
                studentRepository.save(existing);
                log.info("Linked student {} to user {}", mssv, user.getUsername());
            }
            return;
        }
        Student s = Student.builder()
                .id(UUID.randomUUID())
                .userId(user.getId())
                .mssv(mssv)
                .name(name)
                .className(className)
                .courseYear(courseYear)
                .email(email)
                .build();
        studentRepository.save(s);
        log.info("Seeded student {} linked to user {}", mssv, user.getUsername());
    }
}
