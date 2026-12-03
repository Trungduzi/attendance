package com.aface.attendance.service;

import com.aface.attendance.entity.Student;
import com.aface.attendance.repository.FaceProfileRepository;
import com.aface.attendance.repository.FaceReferenceImageRepository;
import com.aface.attendance.repository.StudentRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestTemplate;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class FaceReferenceImageTest {
    @Test void successfulEnrollmentSavesImageAlongsideEmbedding() throws Exception {
        var profiles = mock(FaceProfileRepository.class);
        var images = mock(FaceReferenceImageRepository.class);
        var students = mock(StudentRepository.class);
        var service = new FaceService(profiles, images, students, new ObjectMapper());
        var ai = mock(RestTemplate.class);
        ReflectionTestUtils.setField(service, "restTemplate", ai);
        ReflectionTestUtils.setField(service, "aiBaseUrl", "http://ai");
        var id = UUID.randomUUID();
        when(students.findByMssv("SV001")).thenReturn(Optional.of(Student.builder().id(id).mssv("SV001").build()));
        when(ai.postForEntity(anyString(), any(), eq(Map.class))).thenReturn(ResponseEntity.ok(Map.of("embedding", java.util.Collections.nCopies(512, 0.1), "face_detected", true)));
        var output = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(10, 10, BufferedImage.TYPE_INT_RGB), "png", output);
        var file = new MockMultipartFile("file", "face.png", "image/png", output.toByteArray());
        service.enrollForMssv("SV001", file);
        verify(profiles).save(argThat(p -> p.getStudentId().equals(id) && p.getEmbedding() != null));
        verify(images).save(argThat(image -> image.getStudentId().equals(id) && image.getImageData().length > 0 && image.getUpdatedAt() != null));
    }

    @Test void invalidImageCannotOverwriteExistingProfileOrImage() {
        var profiles = mock(FaceProfileRepository.class);
        var images = mock(FaceReferenceImageRepository.class);
        var students = mock(StudentRepository.class);
        var service = new FaceService(profiles, images, students, new ObjectMapper());
        when(students.findByMssv("SV001")).thenReturn(Optional.of(Student.builder().id(UUID.randomUUID()).build()));
        var file = new MockMultipartFile("file", "face.jpg", "image/jpeg", new byte[]{1, 2, 3});
        assertThrows(IllegalArgumentException.class, () -> service.enrollForMssv("SV001", file));
        verifyNoInteractions(profiles, images);
    }

    @Test void malformedEmbeddingCannotOverwriteProfileOrReference() throws Exception {
        var profiles = mock(FaceProfileRepository.class);
        var images = mock(FaceReferenceImageRepository.class);
        var students = mock(StudentRepository.class);
        var service = new FaceService(profiles, images, students, new ObjectMapper());
        var ai = mock(RestTemplate.class);
        ReflectionTestUtils.setField(service, "restTemplate", ai);
        ReflectionTestUtils.setField(service, "aiBaseUrl", "http://ai");
        when(students.findByMssv("SV001")).thenReturn(Optional.of(Student.builder().id(UUID.randomUUID()).build()));
        var output = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(64, 64, BufferedImage.TYPE_INT_RGB), "png", output);
        var file = new MockMultipartFile("file", "face.png", "image/png", output.toByteArray());
        for (var vector : List.of(List.of(0.1, 0.2), java.util.Collections.nCopies(512, Double.NaN), java.util.Collections.nCopies(512, 0.0))) {
            when(ai.postForEntity(anyString(), any(), eq(Map.class))).thenReturn(ResponseEntity.ok(Map.of("embedding", vector, "face_detected", true)));
            assertThrows(org.springframework.web.server.ResponseStatusException.class, () -> service.enrollForMssv("SV001", file));
        }
        verifyNoInteractions(profiles, images);
    }

    @Test void oversizedDimensionsAreRejectedBeforeInference() throws Exception {
        var students = mock(StudentRepository.class);
        var service = new FaceService(mock(FaceProfileRepository.class), mock(FaceReferenceImageRepository.class), students, new ObjectMapper());
        var ai = mock(RestTemplate.class);
        ReflectionTestUtils.setField(service, "restTemplate", ai);
        when(students.findByMssv("SV001")).thenReturn(Optional.of(Student.builder().id(UUID.randomUUID()).build()));
        var output = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(5000, 10, BufferedImage.TYPE_INT_RGB), "png", output);
        var file = new MockMultipartFile("file", "face.png", "image/png", output.toByteArray());
        assertThrows(IllegalArgumentException.class, () -> service.enrollForMssv("SV001", file));
        verifyNoInteractions(ai);
    }
}
