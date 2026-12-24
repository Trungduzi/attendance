package com.aface.attendance.controller;

import com.aface.attendance.dto.request.LoginRequest;
import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.dto.response.LoginResponse;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.UserRepository;
import com.aface.attendance.security.JwtTokenProvider;
import com.aface.attendance.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import com.aface.attendance.service.AssistantMemory;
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
        public ResponseEntity<ApiResponse<LoginResponse>> login(@Valid @RequestBody LoginRequest req,
                        jakarta.servlet.http.HttpServletRequest request) {
                LoginResponse login = authService.login(req);
                ResponseCookie accessCookie = ResponseCookie.from("accessToken", login.getAccessToken())
                                .httpOnly(true)
                                .secure(false) // true khi chạy https prod
                                .path("/")
                                .maxAge(Duration.ofMinutes(5))
                                .sameSite("Lax")
                                .build();
                ResponseCookie refreshCookie = ResponseCookie.from("refreshToken", login.getRefreshToken())
                                .httpOnly(true)
                                .secure(false)
                                .path("/api/auth/refresh")
                                .maxAge(Duration.ofDays(7))
                                .sameSite("Lax")
                                .build();
                ResponseCookie refreshCookieRoot = ResponseCookie.from("refreshToken", login.getRefreshToken())
                                .httpOnly(true)
                                .secure(false)
                                .path("/")
                                .maxAge(Duration.ofDays(7))
                                .sameSite("Lax")
                                .build();

                // Trả về LoginResponse không cần token trong body nữa (đã set cookie), nhưng
                // giữ để FE cũ tương thích
                return ResponseEntity.ok()
                                .header(HttpHeaders.SET_COOKIE, accessCookie.toString())
                                .header(HttpHeaders.SET_COOKIE, refreshCookie.toString())
                                .header(HttpHeaders.SET_COOKIE, refreshCookieRoot.toString())
                                .header(HttpHeaders.SET_COOKIE, AssistantMemory.sessionCookie(false,
                                                request.isSecure() || "https"
                                                                .equals(request.getHeader("X-Forwarded-Proto"))))
                                .body(ApiResponse.success(login, "Đăng nhập thành công"));
        }

        @PostMapping("/refresh")
        public ResponseEntity<ApiResponse<Map<String, Object>>> refresh(
                        @CookieValue(value = "refreshToken", required = false) String refreshToken) {
                if (refreshToken == null || !tokenProvider.validateToken(refreshToken)) {
                        return ResponseEntity.status(401)
                                        .body(ApiResponse.error(401, "Refresh token không hợp lệ hoặc hết hạn"));
                }
                try {
                        var claims = tokenProvider.parseRefreshToken(refreshToken);
                        String userId = claims.getSubject();
                        User user = userRepository.findById(java.util.UUID.fromString(userId))
                                        .filter(account -> Boolean.TRUE.equals(account.getEnabled())
                                                        && tokenProvider.matchesVersion(refreshToken,
                                                                        account.getPasswordVersion()))
                                        .orElseThrow(() -> new IllegalArgumentException("User không tồn tại"));
                        String newAccessToken = tokenProvider.generateAccessToken(user.getId(), user.getUsername(),
                                        user.getRole(), user.getPasswordVersion());
                        ResponseCookie newAccessCookie = ResponseCookie.from("accessToken", newAccessToken)
                                        .httpOnly(true)
                                        .secure(false)
                                        .path("/")
                                        .maxAge(Duration.ofMinutes(5))
                                        .sameSite("Lax")
                                        .build();
                        return ResponseEntity.ok()
                                        .header(HttpHeaders.SET_COOKIE, newAccessCookie.toString())
                                        .body(ApiResponse.success(Map.of(
                                                        "accessToken", newAccessToken,
                                                        "expiresIn", tokenProvider.getExpirationMs(),
                                                        "role", user.getRole(),
                                                        "username", user.getUsername()), "Làm mới token thành công"));
                } catch (Exception e) {
                        return ResponseEntity.status(401)
                                        .body(ApiResponse.error(401, "Refresh token lỗi: " + e.getMessage()));
                }
        }

        public record ChangePassword(String currentPassword, String newPassword) {
        }

        @PostMapping("/change-password")
        public ResponseEntity<ApiResponse<Void>> changePassword(
                        @org.springframework.security.core.annotation.AuthenticationPrincipal User user,
                        @RequestBody ChangePassword input) {
                authService.changePassword(user, input.currentPassword(), input.newPassword());
                return clearSession("Đổi mật khẩu thành công. Vui lòng đăng nhập lại.");
        }

        @PostMapping("/logout")
        public ResponseEntity<ApiResponse<Void>> logout() {
                return clearSession("Đăng xuất thành công");
        }

        private ResponseEntity<ApiResponse<Void>> clearSession(String message) {
                ResponseCookie clearAccess = ResponseCookie.from("accessToken", "")
                                .httpOnly(true).path("/").maxAge(0).build();
                ResponseCookie clearRefresh = ResponseCookie.from("refreshToken", "")
                                .httpOnly(true).path("/api/auth/refresh").maxAge(0).build();
                ResponseCookie clearRefreshRoot = ResponseCookie.from("refreshToken", "")
                                .httpOnly(true).path("/").maxAge(0).build();
                return ResponseEntity.ok()
                                .header(HttpHeaders.SET_COOKIE, clearAccess.toString())
                                .header(HttpHeaders.SET_COOKIE, clearRefresh.toString())
                                .header(HttpHeaders.SET_COOKIE, clearRefreshRoot.toString())
                                .header(HttpHeaders.SET_COOKIE, AssistantMemory.sessionCookie(true, false))
                                .body(ApiResponse.success(null, message));
        }

        @GetMapping("/me")
        public ResponseEntity<ApiResponse<Object>> me(
                        @org.springframework.security.core.annotation.AuthenticationPrincipal Object principal) {
                return ResponseEntity.ok(ApiResponse.success(principal));
        }
}
