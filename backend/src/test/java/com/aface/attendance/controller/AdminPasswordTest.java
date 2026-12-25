package com.aface.attendance.controller;

import com.aface.attendance.config.SecurityConfig;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.UserRepository;
import com.aface.attendance.security.JwtTokenProvider;
import com.aface.attendance.service.AuthService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = AuthController.class, properties = "app.jwt.secret=admin-password-test-only-jwt-secret-key")
@Import({SecurityConfig.class, AuthService.class, JwtTokenProvider.class})
class AdminPasswordTest {
    private static final String CURRENT = "test current password";
    private static final String NEXT = "mật khẩu mới cho kiểm thử";
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JwtTokenProvider tokens;
    @Autowired PasswordEncoder encoder;
    @MockBean UserRepository users;
    private User admin;

    @BeforeEach void setup() {
        admin = User.builder().id(UUID.randomUUID()).username("admin").enabled(true)
                .role("ADMIN").passwordHash(encoder.encode(CURRENT)).build();
        when(users.findById(admin.getId())).thenReturn(Optional.of(admin));
    }

    private MockHttpServletRequestBuilder change(String current, String next) throws Exception {
        return put("/api/admin/password").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsBytes(Map.of("currentPassword", current, "newPassword", next)));
    }

    private Cookie session() {
        return new Cookie("accessToken", tokens.generateAccessToken(admin));
    }

    @Test void updatesOnlySignedInAccountAndClearsAllLoginCookies() throws Exception {
        when(users.changeAdminPassword(eq(admin.getId()), eq(admin.getPasswordHash()), anyString(), any()))
                .thenReturn(1);
        var response = mvc.perform(change(CURRENT, NEXT).cookie(session()))
                .andExpect(status().isOk()).andReturn().getResponse();
        assertThat(response.getHeaders(HttpHeaders.SET_COOKIE)).hasSize(3)
                .allMatch(header -> header.contains("Max-Age=0"));
        verify(users).changeAdminPassword(eq(admin.getId()), eq(admin.getPasswordHash()),
                argThat(hash -> encoder.matches(NEXT, hash)), any());
    }

    @Test void rejectsWrongCurrentPasswordAndInvalidNewPasswords() throws Exception {
        mvc.perform(change("wrong", NEXT).cookie(session())).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Mật khẩu hiện tại không đúng."));
        for (String invalid : new String[]{CURRENT, "short", " ".repeat(15), "ậ".repeat(25), "😀".repeat(14)}) {
            mvc.perform(change(CURRENT, invalid).cookie(session())).andExpect(status().isBadRequest());
        }
        verify(users, never()).changeAdminPassword(any(), any(), any(), any());
    }

    @Test void requiresAnAuthenticatedAdministrator() throws Exception {
        mvc.perform(change(CURRENT, NEXT)).andExpect(status().isUnauthorized());
        for (String role : new String[]{"TEACHER", "STUDENT"}) {
            admin.setRole(role);
            mvc.perform(change(CURRENT, NEXT).cookie(session())).andExpect(status().isForbidden());
        }
        verify(users, never()).changeAdminPassword(any(), any(), any(), any());
    }

    @Test void concurrentChangeCannotReportSuccess() throws Exception {
        when(users.changeAdminPassword(any(), any(), any(), any())).thenReturn(0);
        mvc.perform(change(CURRENT, NEXT).cookie(session())).andExpect(status().isForbidden())
                .andExpect(header().doesNotExist(HttpHeaders.SET_COOKIE));
    }
}
