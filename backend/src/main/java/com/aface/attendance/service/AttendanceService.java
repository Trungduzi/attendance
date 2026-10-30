package com.aface.attendance.service;

import com.aface.attendance.entity.AttendanceRecord;
import com.aface.attendance.entity.Room;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.*;
import com.aface.attendance.util.QrTokenUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class AttendanceService {

    private final AttendanceSessionRepository sessionRepo;
    private final AttendanceRecordRepository recordRepo;
    private final StudentRepository studentRepo;
    private final EnrollmentRepository enrollmentRepo;
    private final ScheduleRepository scheduleRepo;
    private final RoomRepository roomRepo;
    private final QrTokenUtil qrTokenUtil;
    private final GpsService gpsService;
    private final FaceService faceService;
    private final SimpMessagingTemplate messagingTemplate;

    @Transactional
    public Map<String, Object> check(String qrToken, Double lat, Double lng, String deviceInfo) {
        return check(qrToken, lat, lng, deviceInfo, null, null);
    }

    @Transactional
    public Map<String, Object> check(String qrToken, Double lat, Double lng, String deviceInfo, Boolean isMockLocation) {
        return check(qrToken, lat, lng, deviceInfo, isMockLocation, null);
    }

    @Transactional
    public Map<String, Object> check(String qrToken, Double lat, Double lng, String deviceInfo, Boolean isMockLocation, String imageBase64) {
        // 1. QR/Session - docx:5.4 bước 1
        UUID sessionId;
        try {
            sessionId = qrTokenUtil.validateAndGetSessionId(qrToken);
        } catch (Exception e) {
            throw new IllegalArgumentException("QR không hợp lệ hoặc hết hạn: " + e.getMessage());
        }
        var session = sessionRepo.findById(sessionId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phiên điểm danh"));
        if (!"OPEN".equals(session.getStatus())) throw new IllegalArgumentException("Phiên đã đóng, không thể điểm danh");
        // 2. Enrollment - docx:5.4 bước 2
        UUID studentId = getCurrentStudentId();
        if (studentId == null) throw new IllegalArgumentException("Không xác định được sinh viên");
        var student = studentRepo.findById(studentId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sinh viên"));
        if (!enrollmentRepo.existsByStudentIdAndCourseClassId(student.getId(), session.getCourseClassId())) {
            throw new IllegalArgumentException("Bạn không thuộc lớp học phần này, không thể điểm danh");
        }
        // 3. GPS - docx:5.4 bước 3 - geofencing room.radius_m
        double distanceM = 0;
        // Resolve room via schedule -> roomId
        var scheduleOpt = scheduleRepo.findById(session.getScheduleId());
        Room room = null;
        if (scheduleOpt.isPresent() && scheduleOpt.get().getRoomId() != null) {
            room = roomRepo.findById(scheduleOpt.get().getRoomId()).orElse(null);
        }
        var gpsResult = gpsService.validate(lat, lng, room, isMockLocation);
        distanceM = gpsResult.getDistanceM();

        // 4. Liveness + 5. Face - docx:5.4 steps 4-5 (Phase 8 refinement) - optional if imageBase64 provided
        Double faceConfidence = null;
        Boolean livenessPassed = null;
        if (imageBase64 != null && !imageBase64.isBlank()) {
            // liveness first
            var liveRes = faceService.livenessByBase64(imageBase64);
            livenessPassed = Boolean.TRUE.equals(liveRes.get("passed"));
            // verify face (throws if not matched)
            var verifyRes = faceService.verifyByBase64(imageBase64);
            Object conf = verifyRes.get("confidence");
            faceConfidence = conf instanceof Number n ? n.doubleValue() : null;
            livenessPassed = true;
        }

        // 6. Check trùng - docx:6
        if (recordRepo.existsBySessionIdAndStudentId(sessionId, student.getId())) {
            throw new IllegalArgumentException("Bạn đã điểm danh rồi");
        }
        AttendanceRecord record = AttendanceRecord.builder()
                .id(UUID.randomUUID())
                .sessionId(sessionId)
                .studentId(student.getId())
                .status("PRESENT")
                .lat(lat)
                .lng(lng)
                .distanceM(distanceM)
                .faceConfidence(faceConfidence)
                .livenessPassed(livenessPassed)
                .deviceInfo(deviceInfo)
                .build();
        recordRepo.save(record);
        // Realtime emit docentes: /topic/session/{id} - docx:4.3
        try {
            var payload = new java.util.HashMap<String,Object>();
            payload.put("type", "attendance:new");
            payload.put("sessionId", sessionId.toString());
            payload.put("studentId", student.getId().toString());
            payload.put("mssv", student.getMssv());
            payload.put("name", student.getName());
            payload.put("status", "PRESENT");
            payload.put("distanceM", distanceM);
            if (faceConfidence != null) payload.put("faceConfidence", faceConfidence);
            if (livenessPassed != null) payload.put("livenessPassed", livenessPassed);
            payload.put("createdAt", java.time.Instant.now().toString());
            messagingTemplate.convertAndSend("/topic/session/" + sessionId, payload);
            log.debug("WS emit attendance:new session={} student={}", sessionId, student.getMssv());
        } catch (Exception e) {
            log.warn("WS emit failed {}", e.getMessage());
        }
        var res = new java.util.HashMap<String,Object>();
        res.put("sessionId", sessionId.toString());
        res.put("studentId", student.getId().toString());
        res.put("status", "PRESENT");
        res.put("distanceM", distanceM);
        if (faceConfidence != null) res.put("faceConfidence", faceConfidence);
        if (livenessPassed != null) res.put("livenessPassed", livenessPassed);
        res.put("message", "Điểm danh thành công");
        return res;
    }

    private UUID getCurrentStudentId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof User u) {
            // tìm student theo userId
            var studentOpt = studentRepo.findByUserId(u.getId());
            if (studentOpt.isPresent()) return studentOpt.get().getId();
            // fallback nếu username là MSSV
            var byMssv = studentRepo.findByMssv(u.getUsername());
            if (byMssv.isPresent()) return byMssv.get().getId();
            return null;
        }
        return null;
    }
}
