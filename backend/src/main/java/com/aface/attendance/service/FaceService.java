package com.aface.attendance.service;

import com.aface.attendance.entity.FaceProfile;
import com.aface.attendance.entity.FaceReferenceImage;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.FaceProfileRepository;
import com.aface.attendance.repository.FaceReferenceImageRepository;
import com.aface.attendance.repository.StudentRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@Service
@RequiredArgsConstructor
@Slf4j
public class FaceService {

    private final FaceProfileRepository faceRepo;
    private final FaceReferenceImageRepository imageRepo;
    private final StudentRepository studentRepo;
    private final ObjectMapper objectMapper;

    @Value("${app.ai-service.base-url:http://localhost:8001}")
    private String aiBaseUrl;

    @Value("${app.face.threshold:0.45}")
    private double faceThreshold;

    @Value("${app.face.liveness-enabled:true}")
    private boolean livenessEnabled;

    private final RestTemplate restTemplate = createAiClient();

    private static RestTemplate createAiClient() {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(3_000);
        factory.setReadTimeout(60_000);
        return new RestTemplate(factory);
    }

    private ResponseStatusException invalidAiResponse() {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Dịch vụ AI trả về dữ liệu không hợp lệ");
    }

    private double finiteScore(Map<String, Object> response, String key, double minimum) {
        if (!(response.get(key) instanceof Number value) || !Double.isFinite(value.doubleValue())
                || value.doubleValue() < minimum || value.doubleValue() > 1) throw invalidAiResponse();
        return value.doubleValue();
    }

    private boolean facePassed(Map<String, Object> response) {
        if (!(response.get("passed") instanceof Boolean)) throw invalidAiResponse();
        double confidence = finiteScore(response, "confidence", -1);
        if (!Double.isFinite(faceThreshold) || faceThreshold <= 0 || faceThreshold >= 1) throw invalidAiResponse();
        return Boolean.TRUE.equals(response.get("passed")) && confidence > faceThreshold;
    }

    private List<Double> validatedEmbedding(Map<String, Object> response) {
        if (!Boolean.TRUE.equals(response.get("face_detected"))
                || !(response.get("embedding") instanceof List<?> vector) || vector.size() != 512)
            throw invalidAiResponse();
        List<Double> result = new ArrayList<>(512);
        double norm = 0;
        for (Object item : vector) {
            if (!(item instanceof Number number) || !Double.isFinite(number.doubleValue())) throw invalidAiResponse();
            double value = number.doubleValue();
            norm += value * value;
            result.add(value);
        }
        if (!Double.isFinite(norm) || norm < 1e-24) throw invalidAiResponse();
        return result;
    }

    public Map<String, Object> getStatus() {
        UUID studentId = getCurrentStudentId();
        if (studentId == null) throw new IllegalArgumentException("Không xác định được sinh viên");
        var fp = faceRepo.findById(studentId).orElse(null);
        boolean enrolled = fp != null && fp.getEmbedding() != null;
        return Map.of("studentId", studentId.toString(), "enrolled", enrolled, "verified", enrolled && Boolean.TRUE.equals(fp != null ? fp.getIsVerified() : false));
    }

    public Map<String, Object> verifyByBase64(String base64) {
        UUID studentId = getCurrentStudentId();
        if (studentId == null) throw new IllegalArgumentException("Không xác định được sinh viên");
        FaceProfile fp = faceRepo.findById(studentId).orElseThrow(() -> new IllegalArgumentException("Chưa đăng ký khuôn mặt, vui lòng enroll trước (face-enroll)"));
        if (fp.getEmbedding() == null) throw new IllegalArgumentException("Chưa có embedding");
        byte[] bytes = decodeBase64(base64);
        Map<String, Object> aiRes = callAiVerifyBytes(bytes, fp.getEmbedding());
        boolean passed = facePassed(aiRes);
        double confidence = finiteScore(aiRes, "confidence", -1);
        if (!passed) throw new IllegalArgumentException(String.format("Khuôn mặt không khớp (confidence %.2f, yêu cầu >%.2f)", confidence, faceThreshold));
        return Map.of("verified", passed, "confidence", confidence);
    }

    public double verifyConfidenceByBase64(String base64) {
        // helper for AttendanceService to get confidence without throwing duplicate map
        var res = verifyByBase64(base64);
        Object c = res.get("confidence");
        return c instanceof Number n ? n.doubleValue() : 0.0;
    }

    public Map<String, Object> verifySequence(List<String> frames) {
        if (!livenessEnabled) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Kiểm tra người thật chưa được bật.");
        if (frames == null || frames.size() < 3 || frames.size() > 5)
            throw new IllegalArgumentException("Cần từ 3 đến 5 khung hình để xác thực.");
        UUID studentId = getCurrentStudentId();
        if (studentId == null) throw new IllegalArgumentException("Không xác định được sinh viên");
        FaceProfile profile = faceRepo.findById(studentId).orElseThrow(() -> new IllegalArgumentException("Chưa đăng ký khuôn mặt"));
        if (profile.getEmbedding() == null) throw new IllegalArgumentException("Chưa có hồ sơ khuôn mặt");
        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        Set<String> uniqueFrames = new HashSet<>();
        for (String frame : frames) {
            byte[] bytes = decodeBase64(frame, 1_200_000);
            // Compare decoded bytes, so whitespace or a different data-URL prefix cannot bypass this check.
            if (!uniqueFrames.add(Base64.getEncoder().encodeToString(bytes)))
                throw new IllegalArgumentException("Camera gửi khung hình trùng nhau. Vui lòng quét lại.");
            body.add("files", new ByteArrayResource(bytes) { @Override public String getFilename() { return "face.jpg"; } });
        }
        body.add("reference_embedding", profile.getEmbedding());
        HttpHeaders headers = new HttpHeaders(); headers.setContentType(MediaType.MULTIPART_FORM_DATA);
        Map<String, Object> result;
        try {
            result = restTemplate.postForEntity(aiBaseUrl + "/verify-sequence", new HttpEntity<>(body, headers), Map.class).getBody();
        } catch (HttpClientErrorException e) {
            if (e.getStatusCode().value() == 400 || e.getStatusCode().value() == 422)
                throw new IllegalArgumentException("Ảnh không hợp lệ hoặc phải có đúng một khuôn mặt. Vui lòng quét lại.");
            throw aiUnavailable("xác thực khuôn mặt", e);
        } catch (Exception e) { throw aiUnavailable("xác thực khuôn mặt", e); }
        if (result == null || !(result.get("passed") instanceof Boolean))
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Dịch vụ AI trả về dữ liệu không hợp lệ");
        if (!Boolean.TRUE.equals(result.get("passed"))) {
            if ("face_mismatch".equals(result.get("reason"))) throw new IllegalArgumentException("Khuôn mặt không khớp với hồ sơ. Vui lòng thử lại.");
            if ("duplicate_frames".equals(result.get("reason"))) throw new IllegalArgumentException("Camera gửi khung hình trùng nhau. Vui lòng mở lại camera và quét lại.");
            if ("inconsistent_frames".equals(result.get("reason"))) throw new IllegalArgumentException("Chuỗi ảnh camera không liên tục. Vui lòng giữ nguyên camera và quét lại.");
            throw new IllegalArgumentException("Không xác thực được người thật. Vui lòng nhìn thẳng, đủ sáng và thử lại.");
        }
        if (!(result.get("frames_checked") instanceof Number count) || count.doubleValue() != frames.size())
            throw invalidAiResponse();
        finiteScore(result, "liveness_score", 0);
        if (!facePassed(result)) throw new IllegalArgumentException("Khuôn mặt không khớp với hồ sơ. Vui lòng thử lại.");
        return result;
    }

    public Map<String,Object> verifyVideo(MultipartFile video) {
        if (!livenessEnabled) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Kiểm tra người thật chưa được bật.");
        if (video==null || video.isEmpty() || video.getSize()>6*1024*1024) throw new IllegalArgumentException("Video trống hoặc vượt 6 MB");
        UUID studentId=getCurrentStudentId();
        if(studentId==null) throw new IllegalArgumentException("Không xác định được sinh viên");
        var profile=faceRepo.findById(studentId).orElseThrow(()->new IllegalArgumentException("Chưa có hồ sơ khuôn mặt"));
        MultiValueMap<String,Object> body=new LinkedMultiValueMap<>();
        try {
            body.add("file",new ByteArrayResource(video.getBytes()) { @Override public String getFilename(){return "capture.webm";} });
        } catch(java.io.IOException e) {throw new IllegalArgumentException("Không đọc được video");}
        body.add("reference_embedding",profile.getEmbedding());
        HttpHeaders headers=new HttpHeaders();headers.setContentType(MediaType.MULTIPART_FORM_DATA);
        Map<String,Object> result;
        try {
            result=restTemplate.postForEntity(aiBaseUrl+"/verify-video",new HttpEntity<>(body,headers),Map.class).getBody();
        } catch(HttpClientErrorException e) {
            if(e.getStatusCode().value()==400 || e.getStatusCode().value()==422) throw new IllegalArgumentException("Video chưa hợp lệ. Giữ một khuôn mặt trong khung khoảng 3 giây và thử lại.");
            throw aiUnavailable("xác thực video",e);
        } catch(Exception e) {throw aiUnavailable("xác thực video",e);}
        if(result==null || !(result.get("passed") instanceof Boolean passed)) throw invalidAiResponse();
        boolean review=Boolean.TRUE.equals(result.get("review_required"));
        if(!passed && !review) {
            if("face_mismatch".equals(result.get("reason"))) throw new IllegalArgumentException("Khuôn mặt không khớp với hồ sơ.");
            throw new IllegalArgumentException("Video không hợp lệ hoặc camera bị đứng hình. Vui lòng quét lại.");
        }
        if(passed==review || (review && !"review_required".equals(result.get("reason")))) throw invalidAiResponse();
        if (review) throw new IllegalArgumentException("Chưa xác thực được người thật. Hãy ra nơi đủ sáng, bỏ vật che mặt, nhìn thẳng vào camera và chuyển động tự nhiên trong suốt lần quét, sau đó thử lại.");
        if(!(result.get("frames_checked") instanceof Number count) || count.doubleValue()!=8) throw invalidAiResponse();
        double confidence=finiteScore(result,"confidence",-1), live=finiteScore(result,"liveness_score",0);
        if(!Double.isFinite(faceThreshold)||faceThreshold<=0||faceThreshold>=1) throw invalidAiResponse();
        if(confidence<=faceThreshold) throw new IllegalArgumentException("Khuôn mặt không khớp với hồ sơ.");
        if(!(result.get("temporal_scores") instanceof Map<?,?> temporal)) throw invalidAiResponse();
        double[] limits={.6,.6,.8}; int index=0;
        for(String key:List.of("deepfake","spoof","temporal")) {
            Object value=temporal.get(key);
            if(!(value instanceof Number n)||!Double.isFinite(n.doubleValue())||n.doubleValue()<0||n.doubleValue()>1) throw invalidAiResponse();
            if(passed && n.doubleValue()>=limits[index]) throw invalidAiResponse();
            index++;
        }
        if(passed && live<.5) throw invalidAiResponse();
        if(!(result.get("review_image") instanceof String photo)||photo.length()>1_600_256) throw invalidAiResponse();
        return Map.of("passed",passed,"reviewRequired",review,"confidence",confidence,"image",normalizeAttendanceImage(photo));
    }

    public Map<String, Object> livenessByBase64(String base64) {
        return checkLiveness(decodeBase64(base64));
    }

    private Map<String, Object> checkLiveness(byte[] bytes) {
        if (!livenessEnabled) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Kiểm tra người thật chưa được bật.");
        Map<String, Object> aiRes = callAiLivenessBytes(bytes);
        if (!(aiRes.get("passed") instanceof Boolean passed)) throw invalidAiResponse();
        finiteScore(aiRes, "score", 0);
        if (!Boolean.TRUE.equals(passed)) throw new IllegalArgumentException("Liveness thất bại - vui lòng thử lại (nhìn thẳng, đủ sáng)");
        return aiRes;
    }

    private byte[] decodeBase64(String base64) {
        return decodeBase64(base64, 10 * 1024 * 1024);
    }

    private byte[] decodeBase64(String base64, int maximumBytes) {
        if (base64 == null || base64.isBlank()) throw new IllegalArgumentException("Ảnh khuôn mặt không được trống");
        if (base64.length() > ((long) maximumBytes + 2) / 3 * 4 + 256)
            throw new IllegalArgumentException("Ảnh khuôn mặt vượt kích thước cho phép");
        String clean = base64;
        if (clean.startsWith("data:")) {
            int separator = clean.indexOf(',');
            if (separator < 0 || !clean.substring(0, separator).matches("data:image/(jpeg|jpg|png|webp);base64"))
                throw new IllegalArgumentException("Định dạng ảnh khuôn mặt không hợp lệ");
            clean = clean.substring(separator + 1);
        }
        clean = clean.trim().replaceAll("\\s", "");
        byte[] bytes;
        try { bytes = Base64.getDecoder().decode(clean); } catch (IllegalArgumentException e) { throw new IllegalArgumentException("Ảnh base64 không hợp lệ"); }
        if (bytes.length == 0 || bytes.length > maximumBytes) throw new IllegalArgumentException("Ảnh khuôn mặt trống hoặc vượt kích thước cho phép");
        return bytes;
    }

    private Map<String, Object> callAiVerifyBytes(byte[] bytes, String storedEmbedding) {
        try {
            String url = aiBaseUrl + "/verify";
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);
            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("file", new ByteArrayResource(bytes) { @Override public String getFilename() { return "face.jpg"; }});
            body.add("reference_embedding", storedEmbedding);
            HttpEntity<MultiValueMap<String, Object>> req = new HttpEntity<>(body, headers);
            ResponseEntity<Map> res = restTemplate.postForEntity(url, req, Map.class);
            if (res.getBody() != null) return res.getBody();
        } catch (HttpClientErrorException e) {
            if (e.getStatusCode().value() == 400 || e.getStatusCode().value() == 422)
                throw new IllegalArgumentException("Ảnh không hợp lệ hoặc phải có đúng một khuôn mặt. Vui lòng chụp lại.");
            throw aiUnavailable("xác thực khuôn mặt", e);
        } catch (Exception e) { throw aiUnavailable("xác thực khuôn mặt", e); }
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Dịch vụ AI không trả về kết quả xác thực");
    }

    private Map<String, Object> callAiLivenessBytes(byte[] bytes) {
        try {
            String url = aiBaseUrl + "/liveness";
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);
            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("file", new ByteArrayResource(bytes) { @Override public String getFilename() { return "face.jpg"; }});
            HttpEntity<MultiValueMap<String, Object>> req = new HttpEntity<>(body, headers);
            ResponseEntity<Map> res = restTemplate.postForEntity(url, req, Map.class);
            if (res.getBody() != null) return res.getBody();
        } catch (HttpClientErrorException e) {
            if (e.getStatusCode().value() == 400 || e.getStatusCode().value() == 422)
                throw new IllegalArgumentException("Ảnh không hợp lệ hoặc phải có đúng một khuôn mặt. Vui lòng chụp lại.");
            throw aiUnavailable("kiểm tra liveness", e);
        } catch (Exception e) { throw aiUnavailable("kiểm tra liveness", e); }
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Dịch vụ AI không trả về kết quả liveness");
    }

    @Transactional
    public Map<String, Object> enroll(MultipartFile file) {
        UUID studentId = getCurrentStudentId();
        if (studentId == null) throw new IllegalArgumentException("Không xác định được sinh viên");
        return enrollForStudent(studentId, file);
    }

    @Transactional
    public Map<String, Object> enrollForMssv(String mssv, MultipartFile file) {
        if (mssv == null || mssv.isBlank()) throw new IllegalArgumentException("MSSV không được trống");
        var student = studentRepo.findByMssv(mssv.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sinh viên có MSSV: " + mssv.trim()));
        return enrollForStudent(student.getId(), file);
    }

    @Transactional
    public Map<String, Object> importZip(MultipartFile zipFile) {
        if (zipFile == null || zipFile.isEmpty()) throw new IllegalArgumentException("Vui lòng chọn file ZIP ảnh khuôn mặt");
        List<Map<String, Object>> results = new ArrayList<>();
        int total = 0;
        try (ZipInputStream zip = new ZipInputStream(zipFile.getInputStream())) {
            ZipEntry entry;
            while ((entry = zip.getNextEntry()) != null) {
                if (entry.isDirectory()) continue;
                if (++total > 1000) throw new IllegalArgumentException("ZIP chỉ được chứa tối đa 1000 ảnh mỗi lần");
                String filename = entry.getName().replace('\\', '/');
                filename = filename.substring(filename.lastIndexOf('/') + 1);
                int extensionIndex = filename.lastIndexOf('.');
                String extension = extensionIndex >= 0 ? filename.substring(extensionIndex + 1).toLowerCase(Locale.ROOT) : "";
                String mssv = extensionIndex > 0 ? filename.substring(0, extensionIndex).trim() : "";
                if (!Set.of("jpg", "jpeg", "png").contains(extension) || mssv.isBlank()) {
                    results.add(Map.of("file", filename, "success", false, "message", "Tên file phải là MSSV.jpg, MSSV.jpeg hoặc MSSV.png"));
                    continue;
                }
                byte[] bytes = zip.readAllBytes();
                if (bytes.length == 0 || bytes.length > 10 * 1024 * 1024) {
                    results.add(Map.of("mssv", mssv, "file", filename, "success", false, "message", "Ảnh trống hoặc vượt 10 MB"));
                    continue;
                }
                try {
                    enrollForMssvBytes(mssv, bytes, filename);
                    results.add(Map.of("mssv", mssv, "file", filename, "success", true));
                } catch (Exception error) {
                    results.add(Map.of("mssv", mssv, "file", filename, "success", false, "message", safeMessage(error)));
                }
            }
        } catch (IllegalArgumentException error) {
            throw error;
        } catch (Exception error) {
            throw new IllegalArgumentException("Không thể đọc file ZIP ảnh khuôn mặt");
        }
        long success = results.stream().filter(row -> Boolean.TRUE.equals(row.get("success"))).count();
        return Map.of("total", total, "success", success, "failed", total - success, "results", results);
    }

    private Map<String, Object> enrollForMssvBytes(String mssv, byte[] bytes, String filename) {
        var student = studentRepo.findByMssv(mssv)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy MSSV"));
        byte[] reference = normalizeReferenceImage(bytes);
        Map<String, Object> aiRes = callAiEnrollBytes(bytes, filename);
        List<Double> embedding = validatedEmbedding(aiRes);
        try {
            String embeddingJson = objectMapper.writeValueAsString(embedding);
            FaceProfile fp = faceRepo.findById(student.getId()).orElse(FaceProfile.builder().studentId(student.getId()).build());
            fp.setEmbedding(embeddingJson);
            fp.setIsVerified(true);
            faceRepo.save(fp);
            saveReferenceImage(student.getId(), reference);
            return Map.of("studentId", student.getId().toString(), "verified", true);
        } catch (Exception error) {
            throw new IllegalArgumentException("Không thể lưu hồ sơ khuôn mặt");
        }
    }

    private String safeMessage(Exception error) {
        String message = error.getMessage();
        return message == null || message.isBlank() ? "Không thể tạo hồ sơ khuôn mặt" : message;
    }

    private Map<String, Object> enrollForStudent(UUID studentId, MultipartFile file) {
        byte[] reference;
        try { reference = normalizeReferenceImage(file.getBytes()); }
        catch (java.io.IOException e) { throw new IllegalArgumentException("Không đọc được ảnh khuôn mặt", e); }
        // Gọi AI /enroll
        Map<String, Object> aiRes = callAiEnroll(file);
        List<Double> embedding = validatedEmbedding(aiRes);

        boolean faceDetected = Boolean.TRUE.equals(aiRes.get("face_detected"));
        if (!faceDetected) throw new IllegalArgumentException("Không phát hiện khuôn mặt, vui lòng chụp rõ hơn");

        String embeddingJson;
        try { embeddingJson = objectMapper.writeValueAsString(embedding); } catch (Exception e) { throw new IllegalArgumentException("Lỗi embedding"); }

        FaceProfile fp = faceRepo.findById(studentId).orElse(FaceProfile.builder().studentId(studentId).build());
        fp.setEmbedding(embeddingJson);
        fp.setIsVerified(true);
        faceRepo.save(fp);
        saveReferenceImage(studentId, reference);

        return Map.of("studentId", studentId.toString(), "verified", true, "embeddingSize", embedding.size());
    }

    private byte[] normalizeReferenceImage(byte[] bytes) {
        if (bytes == null || bytes.length == 0 || bytes.length > 10 * 1024 * 1024)
            throw new IllegalArgumentException("Ảnh trống hoặc vượt 10 MB");
        try (var input = javax.imageio.ImageIO.createImageInputStream(new java.io.ByteArrayInputStream(bytes)); var output = new java.io.ByteArrayOutputStream()) {
            var readers = javax.imageio.ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw new IllegalArgumentException("Ảnh không hợp lệ, vui lòng chọn ảnh JPG hoặc PNG");
            var reader = readers.next();
            java.awt.image.BufferedImage image;
            int width, height;
            try {
                reader.setInput(input);
                width = reader.getWidth(0); height = reader.getHeight(0);
                // Validate headers before allocating decoded image buffers.
                if (width < 1 || height < 1 || width > 4096 || height > 4096 || (long) width * height > 12_000_000L)
                    throw new IllegalArgumentException("Kích thước ảnh vượt giới hạn 4096 pixel mỗi chiều hoặc 12 triệu pixel");
                image = reader.read(0);
            } finally { reader.dispose(); }
            var rgb = new java.awt.image.BufferedImage(width, height, java.awt.image.BufferedImage.TYPE_INT_RGB);
            var graphics = rgb.createGraphics();
            try { graphics.setColor(java.awt.Color.WHITE); graphics.fillRect(0, 0, width, height); graphics.drawImage(image, 0, 0, null); }
            finally { graphics.dispose(); }
            if (!javax.imageio.ImageIO.write(rgb, "jpg", output)) throw new IllegalArgumentException("Không thể lưu ảnh khuôn mặt");
            return output.toByteArray();
        } catch (java.io.IOException e) { throw new IllegalArgumentException("Không đọc được ảnh khuôn mặt", e); }
    }

    byte[] normalizeAttendanceImage(String base64) {
        return normalizeReferenceImage(decodeBase64(base64));
    }

    private void saveReferenceImage(UUID studentId, byte[] image) {
        imageRepo.save(FaceReferenceImage.builder().studentId(studentId).imageData(image).updatedAt(java.time.Instant.now()).build());
    }

    public Map<String, Object> verify(MultipartFile file) {
        UUID studentId = getCurrentStudentId();
        if (studentId == null) throw new IllegalArgumentException("Không xác định được sinh viên");
        FaceProfile fp = faceRepo.findById(studentId).orElseThrow(() -> new IllegalArgumentException("Chưa đăng ký khuôn mặt, vui lòng enroll trước"));
        if (fp.getEmbedding() == null) throw new IllegalArgumentException("Chưa có embedding");

        byte[] bytes;
        try { bytes = file.getBytes(); }
        catch (java.io.IOException e) { throw new IllegalArgumentException("Không đọc được ảnh khuôn mặt", e); }
        checkLiveness(bytes);
        Map<String, Object> aiRes = callAiVerifyBytes(bytes, fp.getEmbedding());
        boolean passed = facePassed(aiRes);
        return Map.of("verified", passed, "confidence", finiteScore(aiRes, "confidence", -1));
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
        } catch (Exception e) { throw aiUnavailable("tạo hồ sơ khuôn mặt", e); }
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Dịch vụ AI không trả về embedding");
    }

    private Map<String, Object> callAiEnrollBytes(byte[] bytes, String filename) {
        try {
            String url = aiBaseUrl + "/enroll";
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);
            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("file", new ByteArrayResource(bytes) {
                @Override public String getFilename() { return filename; }
            });
            ResponseEntity<Map> res = restTemplate.postForEntity(url, new HttpEntity<>(body, headers), Map.class);
            if (res.getBody() != null) return res.getBody();
        } catch (Exception error) {
            throw aiUnavailable("tạo hồ sơ khuôn mặt", error);
        }
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Dịch vụ AI không trả về embedding");
    }

    private ResponseStatusException aiUnavailable(String action, Exception cause) {
        log.warn("AI service unavailable while {}: {}", action, cause.getMessage());
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Dịch vụ AI chưa sẵn sàng để " + action);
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
