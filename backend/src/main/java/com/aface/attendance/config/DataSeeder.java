package com.aface.attendance.config;

import com.aface.attendance.entity.User;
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
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(ApplicationArguments args) {
        seedUser("admin", "123456", "ADMIN", "admin@aface.local");
        seedUser("teacher01", "123456", "TEACHER", "teacher01@aface.local");
        seedUser("sv001", "123456", "STUDENT", "sv001@aface.local");
    }

    private void seedUser(String username, String password, String role, String email) {
        if (userRepository.existsByUsername(username)) return;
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
    }
}
