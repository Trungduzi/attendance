package com.aface.attendance.controller;

import com.aface.attendance.dto.request.ChangePasswordRequest;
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
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final JwtTokenProvider tokenProvider;
    private final UserRepository userRepository;

    @PostMapping("/auth/login")
    public ResponseEntity<ApiResponse<LoginResponse>> login(@Valid @RequestBody LoginRequest req) {
        LoginResponse login = authService.login(req);
        // accessToken 5 phút - HttpOnly cookie, browser tự gán, React không cần biết token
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

        // Trả về LoginResponse không cần token trong body nữa (đã set cookie), nhưng giữ để FE cũ tương thích
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, accessCookie.toString())
                .header(HttpHeaders.SET_COOKIE, refreshCookie.toString())
                .header(HttpHeaders.SET_COOKIE, refreshCookieRoot.toString())
                .body(ApiResponse.success(login, "Đăng nhập thành công"));
    }

    @PostMapping("/auth/refresh")
    public ResponseEntity<ApiResponse<Map<String, Object>>> refresh(@CookieValue(value = "refreshToken", required = false) String refreshToken) {
        try {
            var claims = tokenProvider.parseRefreshToken(refreshToken);
            String userId = claims.getSubject();
            User user = userRepository.findById(java.util.UUID.fromString(userId))
                    .filter(account -> tokenProvider.isCurrent(claims, account))
                    .orElseThrow(() -> new IllegalArgumentException("Phiên đăng nhập không hợp lệ"));
            String newAccessToken = tokenProvider.generateAccessToken(user);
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
                            "username", user.getUsername()
                    ), "Làm mới token thành công"));
        } catch (io.jsonwebtoken.JwtException | IllegalArgumentException e) {
            return ResponseEntity.status(401).body(ApiResponse.error(401, "Refresh token không hợp lệ hoặc hết hạn"));
        }
    }

    @PutMapping("/admin/password")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> changePassword(@AuthenticationPrincipal User admin,
                                                             @Valid @RequestBody ChangePasswordRequest request) {
        authService.changeAdminPassword(admin, request);
        return clearSession("Đã đổi mật khẩu. Vui lòng đăng nhập lại.");
    }

    @PostMapping("/auth/logout")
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
                .body(ApiResponse.success(null, message));
    }

    @GetMapping("/auth/me")
    public ResponseEntity<ApiResponse<Object>> me(@AuthenticationPrincipal Object principal) {
        return ResponseEntity.ok(ApiResponse.success(principal));
    }
}
