package com.aface.attendance.service;

import com.aface.attendance.entity.FaceProfile;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.FaceProfileRepository;
import com.aface.attendance.repository.StudentRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class FaceService {

    private final FaceProfileRepository faceRepo;
    private final StudentRepository studentRepo;
    private final ObjectMapper objectMapper;

    @Value("${app.ai-service.base-url:http://localhost:8001}")
    private String aiBaseUrl;

    private final RestTemplate restTemplate = new RestTemplate();

    @Transactional
    public Map<String, Object> enroll(MultipartFile file) {
        UUID studentId = getCurrentStudentId();
        if (studentId == null) throw new IllegalArgumentException("Không xác định được sinh viên");
        // Gọi AI /enroll
        Map<String, Object> aiRes = callAiEnroll(file);
        @SuppressWarnings("unchecked")
        List<Double> embedding = (List<Double>) aiRes.get("embedding");
        if (embedding == null || embedding.isEmpty()) throw new IllegalArgumentException("Không phát hiện khuôn mặt");

        boolean faceDetected = Boolean.TRUE.equals(aiRes.get("face_detected"));
        if (!faceDetected) throw new IllegalArgumentException("Không phát hiện khuôn mặt, vui lòng chụp rõ hơn");

        String embeddingJson;
        try { embeddingJson = objectMapper.writeValueAsString(embedding); } catch (Exception e) { throw new IllegalArgumentException("Lỗi embedding"); }

        FaceProfile fp = faceRepo.findById(studentId).orElse(FaceProfile.builder().studentId(studentId).build());
        fp.setEmbedding(embeddingJson);
        fp.setIsVerified(true);
        faceRepo.save(fp);

        return Map.of("studentId", studentId.toString(), "verified", true, "embeddingSize", embedding.size(), "mock", aiRes.getOrDefault("mock", false));
    }

    public Map<String, Object> verify(MultipartFile file) {
        UUID studentId = getCurrentStudentId();
        if (studentId == null) throw new IllegalArgumentException("Không xác định được sinh viên");
        FaceProfile fp = faceRepo.findById(studentId).orElseThrow(() -> new IllegalArgumentException("Chưa đăng ký khuôn mặt, vui lòng enroll trước"));
        if (fp.getEmbedding() == null) throw new IllegalArgumentException("Chưa có embedding");

        // Gọi AI /verify với embedding hiện tại
        Map<String, Object> aiRes = callAiVerify(file, fp.getEmbedding());
        Double confidence = aiRes.get("confidence") instanceof Number n ? n.doubleValue() : 0.0;
        Boolean passed = (Boolean) aiRes.get("passed");
        if (passed == null) passed = confidence != null && confidence > 0.45;

        return Map.of("verified", passed, "confidence", confidence != null ? confidence : 0.0, "mock", aiRes.getOrDefault("mock", false));
    }

    private Map<String, Object> callAiEnroll(MultipartFile file) {
        try {
            String url = aiBaseUrl + "/enroll";
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);
            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("file", new ByteArrayResource(file.getBytes()) {
                @Override public String getFilename() { return file.getOriginalFilename(); }
            });
            HttpEntity<MultiValueMap<String, Object>> req = new HttpEntity<>(body, headers);
            ResponseEntity<Map> res = restTemplate.postForEntity(url, req, Map.class);
            if (res.getBody() != null) return res.getBody();
        } catch (Exception e) {
            log.warn("AI enroll failed, fallback mock: {}", e.getMessage());
        }
        // fallback mock 10 concurrent
        Map<String, Object> mock = new HashMap<>();
        mock.put("embedding", Collections.nCopies(512, 0.01));
        mock.put("face_detected", true);
        mock.put("mock", true);
        return mock;
    }

    private Map<String, Object> callAiVerify(MultipartFile file, String storedEmbedding) {
        try {
            String url = aiBaseUrl + "/verify";
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);
            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("file", new ByteArrayResource(file.getBytes()) {
                @Override public String getFilename() { return file.getOriginalFilename(); }
            });
            body.add("reference_embedding", storedEmbedding);
            HttpEntity<MultiValueMap<String, Object>> req = new HttpEntity<>(body, headers);
            ResponseEntity<Map> res = restTemplate.postForEntity(url, req, Map.class);
            if (res.getBody() != null) return res.getBody();
        } catch (Exception e) {
            log.warn("AI verify failed, fallback mock pass: {}", e.getMessage());
        }
        Map<String, Object> mock = new HashMap<>();
        mock.put("confidence", 0.85);
        mock.put("passed", true);
        mock.put("mock", true);
        return mock;
    }

    private UUID getCurrentStudentId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof User u) {
            var opt = studentRepo.findByUserId(u.getId());
            if (opt.isPresent()) return opt.get().getId();
            var byMssv = studentRepo.findByMssv(u.getUsername());
            if (byMssv.isPresent()) return byMssv.get().getId();
        }
        return null;
    }
}
