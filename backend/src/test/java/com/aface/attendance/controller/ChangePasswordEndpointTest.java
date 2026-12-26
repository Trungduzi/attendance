package com.aface.attendance.controller;

import com.aface.attendance.config.SecurityConfig;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.UserRepository;
import com.aface.attendance.security.JwtTokenProvider;
import com.aface.attendance.service.AuthService;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import java.util.Optional;
import java.util.UUID;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = AuthController.class, properties = "app.jwt.secret=change-password-endpoint-test-secret-key")
@Import({SecurityConfig.class, AuthService.class, JwtTokenProvider.class})
class ChangePasswordEndpointTest {
    @Autowired MockMvc mvc;
    @Autowired JwtTokenProvider tokens;
    @Autowired PasswordEncoder encoder;
    @MockBean UserRepository users;
    private static final String BODY = """
        {"currentPassword":"old-password","newPassword":"new-password"}
        """;

    @ParameterizedTest @ValueSource(strings = {"ADMIN", "TEACHER", "STUDENT"})
    void sameEndpointChangesOwnPasswordAndRevokesOldSession(String role) throws Exception {
        var user = User.builder().id(UUID.randomUUID()).username("test-user").role(role)
                .enabled(true).passwordHash(encoder.encode("old-password")).build();
        when(users.findById(user.getId())).thenReturn(Optional.of(user));
        when(users.changePassword(eq(user.getId()), eq(0), anyString(), any())).thenReturn(1);
        String token = tokens.generateAccessToken(user.getId(), user.getUsername(), role, 0);
        String refresh = tokens.generateRefreshToken(user.getId(), 0);
        var response = mvc.perform(post("/api/auth/change-password")
                .cookie(new Cookie("accessToken", token)).contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isOk()).andReturn().getResponse();
        assertThat(response.getHeaders(HttpHeaders.SET_COOKIE)).hasSize(4)
                .allMatch(header -> header.contains("Max-Age=0"));
        verify(users).changePassword(eq(user.getId()), eq(0),
                argThat(hash -> encoder.matches("new-password", hash)), any());
        user.setPasswordVersion(1);
        mvc.perform(post("/api/auth/change-password").cookie(new Cookie("accessToken", token))
                .contentType(MediaType.APPLICATION_JSON).content(BODY)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/refresh").cookie(new Cookie("refreshToken", refresh)))
                .andExpect(status().isUnauthorized());
    }

    @Test void anonymousCannotChangePassword() throws Exception {
        mvc.perform(post("/api/auth/change-password").contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(users);
    }
}
