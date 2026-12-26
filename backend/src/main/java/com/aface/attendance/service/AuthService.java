package com.aface.attendance.service;

import com.aface.attendance.dto.request.LoginRequest;
import com.aface.attendance.dto.response.LoginResponse;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.UserRepository;
import com.aface.attendance.security.JwtTokenProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider tokenProvider;

    @org.springframework.transaction.annotation.Transactional
    public void changePassword(User user, String current, String next) {
        if (user == null || !Boolean.TRUE.equals(user.getEnabled())
                || !("STUDENT".equals(user.getRole()) || "TEACHER".equals(user.getRole()) || "ADMIN".equals(user.getRole()))) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.FORBIDDEN, "Tài khoản không được phép đổi mật khẩu tại đây.");
        }
        if (current == null || current.isBlank() || !passwordEncoder.matches(current, user.getPasswordHash())) {
            throw new IllegalArgumentException("Mật khẩu hiện tại không đúng.");
        }
        if (next == null || next.isBlank() || next.codePointCount(0, next.length()) < 8
                || next.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("Mật khẩu mới cần ít nhất 8 ký tự và tối đa 72 byte.");
        }
        if (passwordEncoder.matches(next, user.getPasswordHash())) {
            throw new IllegalArgumentException("Mật khẩu mới phải khác mật khẩu hiện tại.");
        }
        if (userRepository.changePassword(user.getId(), user.getPasswordVersion(),
                passwordEncoder.encode(next), java.time.Instant.now()) != 1) {
            throw new IllegalArgumentException("Tài khoản đã thay đổi. Vui lòng đăng nhập lại.");
        }
    }

    public LoginResponse login(LoginRequest req) {
        User user = userRepository.findByUsername(req.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("Sai username hoặc password"));
        if (!passwordEncoder.matches(req.getPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Sai username hoặc password");
        }
        if (!Boolean.TRUE.equals(user.getEnabled())) {
            throw new IllegalArgumentException("Tài khoản đã bị khóa");
        }
        String accessToken = tokenProvider.generateAccessToken(user.getId(), user.getUsername(), user.getRole(), user.getPasswordVersion());
        String refreshToken = tokenProvider.generateRefreshToken(user.getId(), user.getPasswordVersion());
        return LoginResponse.builder()
                .id(user.getId().toString())
                .username(user.getUsername())
                .role(user.getRole())
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .expiresIn(tokenProvider.getExpirationMs())
                .build();
    }
}
