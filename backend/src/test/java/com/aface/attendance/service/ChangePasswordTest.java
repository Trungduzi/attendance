package com.aface.attendance.service;

import com.aface.attendance.entity.User;
import com.aface.attendance.repository.UserRepository;
import com.aface.attendance.security.JwtTokenProvider;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.server.ResponseStatusException;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ChangePasswordTest {
    final UserRepository users = mock(UserRepository.class);
    final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(4);
    final JwtTokenProvider jwt = new JwtTokenProvider("x".repeat(64), 60000, 60000);
    final AuthService service = new AuthService(users, encoder, jwt);
    final User user = User.builder().id(UUID.randomUUID()).enabled(true).role("STUDENT")
            .passwordHash(encoder.encode("old-password")).build();

    @ParameterizedTest @ValueSource(strings = {"STUDENT","TEACHER","ADMIN"})
    void changesOwnPassword(String role) {
        user.setRole(role);
        when(users.changePassword(eq(user.getId()), eq(0), anyString(), any())).thenReturn(1);
        service.changePassword(user,"old-password","new-password");
        verify(users).changePassword(eq(user.getId()),eq(0),
                argThat(hash -> encoder.matches("new-password",hash)),any());
        for (String token : new String[]{jwt.generateAccessToken(user.getId(),"demo",role,0),
                jwt.generateRefreshToken(user.getId(),0)}) {
            assertTrue(jwt.matchesVersion(token,0));
            assertFalse(jwt.matchesVersion(token,1));
        }
    }

    @Test void rejectsInvalidChange() {
        assertThrows(IllegalArgumentException.class, () -> service.changePassword(user,"wrong","new-password"));
        for (String invalid : new String[]{"short","old-password"," ".repeat(10),"ệ".repeat(25)})
            assertThrows(IllegalArgumentException.class, () -> service.changePassword(user,"old-password",invalid));
        user.setRole("UNKNOWN");
        assertThrows(ResponseStatusException.class, () -> service.changePassword(user,"old-password","new-password"));
        verifyNoInteractions(users);
    }
}
