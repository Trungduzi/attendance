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
        ReflectionTestUtils.setField(service, "faceThreshold", 0.45);
    }

    @AfterEach void clearAuth() { SecurityContextHolder.clearContext(); }

    @Test void disabledLivenessCannotBecomeSuccessfulVerification() {
        ReflectionTestUtils.setField(service, "livenessEnabled", false);
        assertThrows(ResponseStatusException.class, () -> service.verify(photo));
        assertThrows(ResponseStatusException.class, () -> service.verifySequence(List.of("YQ==", "Yg==", "Yw==")));
        verifyNoInteractions(ai);
    }

    @Test void verifiesOnlyAfterLivenessPasses() {
        when(ai.postForEntity(eq("http://ai/liveness"), any(), eq(Map.class))).thenReturn(ResponseEntity.ok(Map.of("passed", true, "score", 0.9)));
        when(ai.postForEntity(eq("http://ai/verify"), any(), eq(Map.class))).thenReturn(ResponseEntity.ok(Map.of("passed", true, "confidence", 0.9)));
        assertEquals(true, service.verify(photo).get("verified"));
        var order = inOrder(ai);
        order.verify(ai).postForEntity(eq("http://ai/liveness"), any(), eq(Map.class));
        order.verify(ai).postForEntity(eq("http://ai/verify"), any(), eq(Map.class));
    }

    @Test void rejectsSpoofWithoutCallingFaceComparison() {
        when(ai.postForEntity(eq("http://ai/liveness"), any(), eq(Map.class))).thenReturn(ResponseEntity.ok(Map.of("passed", false, "score", 0.1)));
        assertThrows(IllegalArgumentException.class, () -> service.verify(photo));
        verify(ai, never()).postForEntity(eq("http://ai/verify"), any(), eq(Map.class));
    }

    @Test void unavailableLivenessCannotPassVerification() {
        when(ai.postForEntity(eq("http://ai/liveness"), any(), eq(Map.class))).thenThrow(new RuntimeException("unavailable"));
        assertThrows(ResponseStatusException.class, () -> service.verify(photo));
        verify(ai, never()).postForEntity(eq("http://ai/verify"), any(), eq(Map.class));
    }

    @Test void invalidFaceImageDoesNotReportAiUnavailable() {
        when(ai.postForEntity(eq("http://ai/liveness"), any(), eq(Map.class))).thenReturn(ResponseEntity.ok(Map.of("passed", true, "score", 0.9)));
        when(ai.postForEntity(eq("http://ai/verify"), any(), eq(Map.class))).thenThrow(HttpClientErrorException.create(HttpStatus.UNPROCESSABLE_ENTITY, "bad image", null, null, null));
        var error = assertThrows(IllegalArgumentException.class, () -> service.verify(photo));
        assertTrue(error.getMessage().contains("khuôn mặt"));
    }

    @Test void sequenceRequiresAllFramesToBeCheckedByAi() {
        var frames = List.of("YQ==", "Yg==", "Yw==");
        when(ai.postForEntity(eq("http://ai/verify-sequence"), any(), eq(Map.class)))
                .thenReturn(ResponseEntity.ok(Map.of("passed", true, "confidence", 0.9, "frames_checked", 2)));
        assertThrows(ResponseStatusException.class, () -> service.verifySequence(frames));
    }

    @Test void sequenceRejectsAiLivenessFailure() {
        var frames = List.of("YQ==", "Yg==", "Yw==");
        when(ai.postForEntity(eq("http://ai/verify-sequence"), any(), eq(Map.class)))
                .thenReturn(ResponseEntity.ok(Map.of("passed", false, "reason", "liveness")));
        assertThrows(IllegalArgumentException.class, () -> service.verifySequence(frames));
    }

    @Test void sequenceRejectsMalformedSuccessWithoutTrustingPassedFlag() {
        var frames = List.of("YQ==", "Yg==", "Yw==");
        var result = new HashMap<String, Object>(Map.of("passed", true, "confidence", 0.9, "liveness_score", 0.9, "frames_checked", 3));
        when(ai.postForEntity(eq("http://ai/verify-sequence"), any(), eq(Map.class))).thenAnswer(invocation -> ResponseEntity.ok(new HashMap<>(result)));
        for (double invalid : new double[]{Double.NaN, Double.POSITIVE_INFINITY, -1.1, 1.1}) {
            result.put("confidence", invalid);
            assertThrows(ResponseStatusException.class, () -> service.verifySequence(frames));
        }
        result.put("confidence", 0.9);
        result.put("frames_checked", 3.5);
        assertThrows(ResponseStatusException.class, () -> service.verifySequence(frames));
        result.put("frames_checked", 3);
        result.put("liveness_score", Double.NaN);
        assertThrows(ResponseStatusException.class, () -> service.verifySequence(frames));
        result.remove("liveness_score");
        assertThrows(ResponseStatusException.class, () -> service.verifySequence(frames));
    }

    @Test void sequenceUsesBackendFaceThresholdAndAcceptsCompleteValidResult() {
        var frames = List.of("YQ==", "Yg==", "Yw==");
        when(ai.postForEntity(eq("http://ai/verify-sequence"), any(), eq(Map.class)))
            .thenReturn(ResponseEntity.ok(Map.of("passed", true, "confidence", 0.45, "liveness_score", 0.9, "frames_checked", 3)),
                        ResponseEntity.ok(Map.of("passed", true, "confidence", 0.9, "liveness_score", 0.9, "frames_checked", 3)));
        assertThrows(IllegalArgumentException.class, () -> service.verifySequence(frames));
        assertEquals(0.9, service.verifySequence(frames).get("confidence"));
    }

    @Test void duplicateBytesCannotBypassValidationUsingDataUrlOrWhitespace() {
        assertThrows(IllegalArgumentException.class, () -> service.verifySequence(List.of("YQ==", "data:image/jpeg;base64,YQ==", "Yg==")));
        assertThrows(IllegalArgumentException.class, () -> service.verifySequence(List.of("YQ==", "Y Q==", "Yg==")));
        verifyNoInteractions(ai);
    }

    @Test void invalidOrOversizedFramesDoNotReachAi() {
        assertThrows(IllegalArgumentException.class, () -> service.verifySequence(null));
        assertThrows(IllegalArgumentException.class, () -> service.verifySequence(List.of("YQ==")));
        assertThrows(IllegalArgumentException.class, () -> service.verifySequence(Arrays.asList(null, "YQ==", "Yg==")));
        assertThrows(IllegalArgumentException.class, () -> service.verifySequence(List.of("A".repeat(1_600_300), "Yg==", "Yw==")));
        assertThrows(IllegalArgumentException.class, () -> service.verifySequence(List.of("data:text/html;base64,YQ==", "Yg==", "Yw==")));
        verifyNoInteractions(ai);
    }

    @Test void malformedSingleImageResultsFailClosed() {
        when(ai.postForEntity(eq("http://ai/liveness"), any(), eq(Map.class))).thenReturn(ResponseEntity.ok(Map.of("passed", true, "score", 0.9)));
        when(ai.postForEntity(eq("http://ai/verify"), any(), eq(Map.class))).thenReturn(ResponseEntity.ok(Map.of("passed", true, "confidence", Double.NaN)));
        assertThrows(ResponseStatusException.class, () -> service.verify(photo));
        when(ai.postForEntity(eq("http://ai/liveness"), any(), eq(Map.class))).thenReturn(ResponseEntity.ok(Map.of("passed", "true", "score", 0.9)));
        assertThrows(ResponseStatusException.class, () -> service.verify(photo));
    }
}
