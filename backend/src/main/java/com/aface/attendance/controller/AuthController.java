package com.aface.attendance.controller;

import com.aface.attendance.dto.request.LoginRequest;
import com.aface.attendance.dto.response.LoginResponse;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.UserRepository;
import com.aface.attendance.security.JwtTokenProvider;
import com.aface.attendance.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final JwtTokenProvider tokenProvider;
    private final UserRepository userRepository;

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest req) {
        LoginResponse login = authService.login(req);
        // Chuẩn bảo mật: refreshToken HttpOnly cookie (7 ngày), accessToken chỉ trả về body -> FE lưu memory (5 phút)
        ResponseCookie refreshCookie = ResponseCookie.from("refreshToken", login.getRefreshToken())
                .httpOnly(true)
                .secure(false) // true khi có https prod
                .path("/api/auth/refresh")
                .maxAge(Duration.ofDays(7))
                .sameSite("Lax")
                .build();
        // refreshToken ở path / để FE logout có thể xóa, nhưng chính vẫn là /api/auth/refresh
        ResponseCookie refreshCookieRoot = ResponseCookie.from("refreshToken", login.getRefreshToken())
                .httpOnly(true)
                .secure(false)
                .path("/")
                .maxAge(Duration.ofDays(7))
                .sameSite("Lax")
                .build();

        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, refreshCookie.toString())
                .header(HttpHeaders.SET_COOKIE, refreshCookieRoot.toString())
                .body(login);
    }

    @PostMapping("/refresh")
    public ResponseEntity<Map<String, Object>> refresh(@CookieValue(value = "refreshToken", required = false) String refreshToken) {
        if (refreshToken == null || !tokenProvider.validateToken(refreshToken)) {
            return ResponseEntity.status(401).body(Map.of("message", "Refresh token không hợp lệ hoặc hết hạn"));
        }
        // kiểm tra type refresh
        try {
            var claims = tokenProvider.parseRefreshToken(refreshToken);
            String userId = claims.getSubject();
            User user = userRepository.findById(java.util.UUID.fromString(userId))
                    .orElseThrow(() -> new IllegalArgumentException("User không tồn tại"));
            String newAccessToken = tokenProvider.generateAccessToken(user.getId(), user.getUsername(), user.getRole());
            return ResponseEntity.ok(Map.of(
                    "accessToken", newAccessToken,
                    "expiresIn", tokenProvider.getExpirationMs(),
                    "role", user.getRole(),
                    "username", user.getUsername()
            ));
        } catch (Exception e) {
            return ResponseEntity.status(401).body(Map.of("message", "Refresh token lỗi: " + e.getMessage()));
        }
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout() {
        ResponseCookie clearRefresh = ResponseCookie.from("refreshToken", "")
                .httpOnly(true).path("/api/auth/refresh").maxAge(0).build();
        ResponseCookie clearRefreshRoot = ResponseCookie.from("refreshToken", "")
                .httpOnly(true).path("/").maxAge(0).build();
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, clearRefresh.toString())
                .header(HttpHeaders.SET_COOKIE, clearRefreshRoot.toString())
                .build();
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(@org.springframework.security.core.annotation.AuthenticationPrincipal Object principal) {
        return ResponseEntity.ok(principal);
    }
}
