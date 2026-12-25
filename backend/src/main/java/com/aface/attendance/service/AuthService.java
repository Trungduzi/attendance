package com.aface.attendance.service;

import com.aface.attendance.dto.request.ChangePasswordRequest;
import com.aface.attendance.dto.request.LoginRequest;
import com.aface.attendance.dto.response.LoginResponse;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.UserRepository;
import com.aface.attendance.security.JwtTokenProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Instant;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider tokenProvider;

    public LoginResponse login(LoginRequest req) {
        User user = userRepository.findByUsername(req.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("Sai username hoặc password"));
        if (!passwordEncoder.matches(req.getPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Sai username hoặc password");
        }
        if (!Boolean.TRUE.equals(user.getEnabled())) {
            throw new IllegalArgumentException("Tài khoản đã bị khóa");
        }
        String accessToken = tokenProvider.generateAccessToken(user);
        String refreshToken = tokenProvider.generateRefreshToken(user);
        return LoginResponse.builder()
                .id(user.getId().toString())
                .username(user.getUsername())
                .role(user.getRole())
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .expiresIn(tokenProvider.getExpirationMs())
                .build();
    }

    @Transactional
    public void changeAdminPassword(User admin, ChangePasswordRequest request) {
        if (admin == null || !"ADMIN".equals(admin.getRole()) || !Boolean.TRUE.equals(admin.getEnabled())) {
            throw new AccessDeniedException("Tài khoản không có quyền đổi mật khẩu quản trị viên");
        }
        String current = request.getCurrentPassword();
        String next = request.getNewPassword();
        if (next.codePointCount(0, next.length()) < 15) {
            throw new IllegalArgumentException("Mật khẩu mới cần ít nhất 15 ký tự.");
        }
        if (next.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("Mật khẩu mới vượt quá 72 byte. Vui lòng dùng mật khẩu ngắn hơn.");
        }
        if (current.getBytes(StandardCharsets.UTF_8).length > 72 || !passwordEncoder.matches(current, admin.getPasswordHash())) {
            throw new IllegalArgumentException("Mật khẩu hiện tại không đúng.");
        }
        if (next.equals(current)) {
            throw new IllegalArgumentException("Mật khẩu mới phải khác mật khẩu hiện tại.");
        }
        int updated = userRepository.changeAdminPassword(admin.getId(), admin.getPasswordHash(),
                passwordEncoder.encode(next), Instant.now());
        if (updated != 1) {
            throw new AccessDeniedException("Tài khoản đã thay đổi. Vui lòng đăng nhập lại.");
        }
    }
}
