package com.aface.attendance.security;

import com.aface.attendance.controller.AuthController;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.UserRepository;
import com.aface.attendance.service.AuthService;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;

import java.nio.charset.StandardCharsets;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class PasswordVersionTest {
    private static final String SECRET = "test-only-key-for-password-version-checks";
    private final User user = User.builder().id(UUID.randomUUID()).role("ADMIN")
            .username("admin").enabled(true).passwordHash("test-hash").build();
    private final UserRepository users = mock(UserRepository.class);
    private final JwtTokenProvider tokens = new JwtTokenProvider(SECRET, 300_000, 600_000);
    private final JwtAuthFilter filter = new JwtAuthFilter(tokens, users);
    private final AuthController controller = new AuthController(mock(AuthService.class), tokens, users);

    @BeforeEach void setup() {
        when(users.findById(user.getId())).thenReturn(Optional.of(user));
    }

    @AfterEach void clear() {
        SecurityContextHolder.clearContext();
    }

    private boolean authenticated(String token) throws Exception {
        SecurityContextHolder.clearContext();
        var request = new MockHttpServletRequest();
        request.setCookies(new Cookie("accessToken", token));
        filter.doFilter(request, new MockHttpServletResponse(), new MockFilterChain());
        return SecurityContextHolder.getContext().getAuthentication() != null;
    }

    @Test void passwordChangeRevokesAccessAndRefreshAndAllowsNewSessions() throws Exception {
        String access = tokens.generateAccessToken(user);
        String refresh = tokens.generateRefreshToken(user);
        assertTrue(authenticated(access));
        assertEquals(200, controller.refresh(refresh).getStatusCode().value());

        user.setPasswordVersion(1);
        assertFalse(authenticated(access));
        assertEquals(401, controller.refresh(refresh).getStatusCode().value());
        assertTrue(authenticated(tokens.generateAccessToken(user)));
        var renewed = controller.refresh(tokens.generateRefreshToken(user));
        assertEquals(200, renewed.getStatusCode().value());
        assertTrue(authenticated((String) renewed.getBody().getData().get("accessToken")));
    }

    @Test void legacyTokensAreAcceptedOnlyAtVersionZero() throws Exception {
        var key = Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8));
        String id = user.getId().toString();
        String access = Jwts.builder().subject(id).claim("role", "ADMIN").signWith(key).compact();
        String refresh = Jwts.builder().subject(id).claim("type", "refresh").signWith(key).compact();
        assertTrue(authenticated(access));
        assertEquals(200, controller.refresh(refresh).getStatusCode().value());

        user.setPasswordVersion(1);
        assertFalse(authenticated(access));
        assertEquals(401, controller.refresh(refresh).getStatusCode().value());
    }

    @Test void invalidOrSwappedTokensAreRejected() throws Exception {
        assertFalse(authenticated(tokens.generateRefreshToken(user)));
        assertEquals(401, controller.refresh(tokens.generateAccessToken(user)).getStatusCode().value());
        assertEquals(401, controller.refresh(null).getStatusCode().value());
    }

    @Test void userProfileDoesNotExposePasswordFields() {
        var profile = new ObjectMapper().valueToTree(user);
        assertEquals("admin", profile.get("username").asText());
        assertFalse(profile.has("passwordHash"));
        assertFalse(profile.has("passwordVersion"));
    }
}
