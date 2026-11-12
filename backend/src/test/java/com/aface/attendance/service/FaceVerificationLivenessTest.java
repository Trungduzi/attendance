package com.aface.attendance.service;

import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class FaceVerificationLivenessTest {
    private final FaceProfileRepository profiles = mock(FaceProfileRepository.class);
    private final StudentRepository students = mock(StudentRepository.class);
    private final RestTemplate ai = mock(RestTemplate.class);
    private final FaceService service = new FaceService(profiles, mock(FaceReferenceImageRepository.class), students, new ObjectMapper());
    private final MockMultipartFile photo = new MockMultipartFile("file", "face.jpg", "image/jpeg", new byte[]{1, 2, 3});

    FaceVerificationLivenessTest() {
        UUID userId = UUID.randomUUID(), studentId = UUID.randomUUID();
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(User.builder().id(userId).build(), null, List.of()));
        when(students.findByUserId(userId)).thenReturn(Optional.of(Student.builder().id(studentId).build()));
        when(profiles.findById(studentId)).thenReturn(Optional.of(FaceProfile.builder().studentId(studentId).embedding("[0.1]").build()));
        ReflectionTestUtils.setField(service, "restTemplate", ai);
        ReflectionTestUtils.setField(service, "aiBaseUrl", "http://ai");
        ReflectionTestUtils.setField(service, "livenessEnabled", true);
    }

    @AfterEach void clearAuth() { SecurityContextHolder.clearContext(); }

    @Test void verifiesOnlyAfterLivenessPasses() {
        when(ai.postForEntity(eq("http://ai/liveness"), any(), eq(Map.class))).thenReturn(ResponseEntity.ok(Map.of("passed", true)));
        when(ai.postForEntity(eq("http://ai/verify"), any(), eq(Map.class))).thenReturn(ResponseEntity.ok(Map.of("passed", true, "confidence", 0.9)));
        assertEquals(true, service.verify(photo).get("verified"));
        var order = inOrder(ai);
        order.verify(ai).postForEntity(eq("http://ai/liveness"), any(), eq(Map.class));
        order.verify(ai).postForEntity(eq("http://ai/verify"), any(), eq(Map.class));
    }

    @Test void rejectsSpoofWithoutCallingFaceComparison() {
        when(ai.postForEntity(eq("http://ai/liveness"), any(), eq(Map.class))).thenReturn(ResponseEntity.ok(Map.of("passed", false)));
        assertThrows(IllegalArgumentException.class, () -> service.verify(photo));
        verify(ai, never()).postForEntity(eq("http://ai/verify"), any(), eq(Map.class));
    }

    @Test void unavailableLivenessCannotPassVerification() {
        when(ai.postForEntity(eq("http://ai/liveness"), any(), eq(Map.class))).thenThrow(new RuntimeException("unavailable"));
        assertThrows(ResponseStatusException.class, () -> service.verify(photo));
        verify(ai, never()).postForEntity(eq("http://ai/verify"), any(), eq(Map.class));
    }

    @Test void invalidFaceImageDoesNotReportAiUnavailable() {
        when(ai.postForEntity(eq("http://ai/liveness"), any(), eq(Map.class))).thenReturn(ResponseEntity.ok(Map.of("passed", true)));
        when(ai.postForEntity(eq("http://ai/verify"), any(), eq(Map.class))).thenThrow(HttpClientErrorException.create(HttpStatus.UNPROCESSABLE_ENTITY, "bad image", null, null, null));
        var error = assertThrows(IllegalArgumentException.class, () -> service.verify(photo));
        assertTrue(error.getMessage().contains("khuôn mặt"));
    }
}
