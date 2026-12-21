package com.aface.attendance.service;

import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;
import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class FaceVideoVerificationTest {
    final RestTemplate ai=mock(RestTemplate.class);
    final FaceProfileRepository profiles=mock(FaceProfileRepository.class);
    final StudentRepository students=mock(StudentRepository.class);
    final FaceService service=new FaceService(profiles,mock(FaceReferenceImageRepository.class),students,new ObjectMapper());
    final MockMultipartFile video=new MockMultipartFile("video","capture.webm","video/webm",new byte[]{1,2,3});
    final Map<String,Object> response=new HashMap<>();

    FaceVideoVerificationTest() throws Exception {
        UUID user=UUID.randomUUID(),student=UUID.randomUUID();
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(User.builder().id(user).build(),null,List.of()));
        when(students.findByUserId(user)).thenReturn(Optional.of(Student.builder().id(student).build()));
        when(profiles.findById(student)).thenReturn(Optional.of(FaceProfile.builder().studentId(student).embedding("[0.1]").build()));
        ReflectionTestUtils.setField(service,"restTemplate",ai);
        ReflectionTestUtils.setField(service,"aiBaseUrl","http://ai");
        ReflectionTestUtils.setField(service,"livenessEnabled",true);
        ReflectionTestUtils.setField(service,"faceThreshold",.45);
        ByteArrayOutputStream jpeg=new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(64,64,BufferedImage.TYPE_INT_RGB),"jpg",jpeg);
        response.putAll(Map.of("passed",true,"review_required",false,"confidence",.9,"liveness_score",.9,
                "frames_checked",8,"temporal_scores",Map.of("deepfake",.1,"spoof",.1,"temporal",.1),
                "review_image",Base64.getEncoder().encodeToString(jpeg.toByteArray())));
        when(ai.postForEntity(eq("http://ai/verify-video"),any(),eq(Map.class)))
                .thenAnswer(invocation->ResponseEntity.ok(new HashMap<>(response)));
    }

    @AfterEach void clearAuth(){SecurityContextHolder.clearContext();}

    @Test void acceptsCompleteResultAndServerEvidence() {
        var result=service.verifyVideo(video);
        assertEquals(true,result.get("passed"));assertEquals(false,result.get("reviewRequired"));
        assertTrue(((byte[])result.get("image")).length>0);
    }

    @Test void uncertainLivenessIsReviewAndNeverPassed() {
        response.put("passed",false);response.put("review_required",true);response.put("reason","review_required");
        response.put("temporal_scores",Map.of("deepfake",.9,"spoof",.9,"temporal",.9));
        var error=assertThrows(IllegalArgumentException.class,()->service.verifyVideo(video));
        assertTrue(error.getMessage().contains("Ch\u01b0a x\u00e1c th\u1ef1c \u0111\u01b0\u1ee3c ng\u01b0\u1eddi th\u1eadt"));
        response.put("confidence",.3);
        assertThrows(IllegalArgumentException.class,()->service.verifyVideo(video));
    }

    @Test void passedFlagCannotOverrideMissingOrFailedVideoChecks() {
        response.put("temporal_scores",Map.of("deepfake",.1,"spoof",.6,"temporal",.1));
        assertThrows(ResponseStatusException.class,()->service.verifyVideo(video));
        response.put("temporal_scores",Map.of("deepfake",.1,"spoof",.1,"temporal",.1));
        response.put("frames_checked",7);
        assertThrows(ResponseStatusException.class,()->service.verifyVideo(video));
        response.put("frames_checked",8);response.put("liveness_score",.49);
        assertThrows(ResponseStatusException.class,()->service.verifyVideo(video));
        response.put("liveness_score",.9);response.remove("review_image");
        assertThrows(ResponseStatusException.class,()->service.verifyVideo(video));
    }

    @Test void invalidThresholdsAndContradictoryReviewFailClosed() {
        for(double threshold:new double[]{Double.NaN,0,-1,1}){
            ReflectionTestUtils.setField(service,"faceThreshold",threshold);
            assertThrows(ResponseStatusException.class,()->service.verifyVideo(video));
        }
        ReflectionTestUtils.setField(service,"faceThreshold",.45);
        response.put("review_required",true);
        assertThrows(ResponseStatusException.class,()->service.verifyVideo(video));
    }

    @Test void disabledLivenessAndOversizedVideoNeverReachAi() {
        ReflectionTestUtils.setField(service,"livenessEnabled",false);
        assertThrows(ResponseStatusException.class,()->service.verifyVideo(video));
        ReflectionTestUtils.setField(service,"livenessEnabled",true);
        assertThrows(IllegalArgumentException.class,()->service.verifyVideo(new MockMultipartFile("video",new byte[6*1024*1024+1])));
        verifyNoInteractions(ai);
    }
}
