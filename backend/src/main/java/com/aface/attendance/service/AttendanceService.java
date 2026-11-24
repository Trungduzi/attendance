package com.aface.attendance.service;

import com.aface.attendance.entity.AttendanceRecord;
import com.aface.attendance.entity.AttendanceImage;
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
    private final AttendanceImageRepository imageRepo;
    private final AttendanceAdjustmentRepository adjustmentRepo;
    private final StudentRepository studentRepo;
    private final EnrollmentRepository enrollmentRepo;
    private final ScheduleRepository scheduleRepo;
    private final RoomRepository roomRepo;
    private final QrTokenUtil qrTokenUtil;
    private final GpsService gpsService;
    private final FaceService faceService;
    private final AttendanceEventPublisher events;
    private final AttendancePolicyService policy;

    @Transactional
    public Map<String, Object> check(UUID scheduleId, String qrToken, Double lat, Double lng, String deviceInfo, Boolean isMockLocation, String imageBase64) {
        if (scheduleId == null) throw new IllegalArgumentException("Vui lòng chọn buổi học trước khi điểm danh");
        // 1. QR/Session - docx:5.4 bước 1
        UUID sessionId;
        try {
            sessionId = qrTokenUtil.validateAndGetSessionId(qrToken);
        } catch (Exception e) {
            throw new IllegalArgumentException("QR không hợp lệ hoặc hết hạn: " + e.getMessage());
        }
        var session = sessionRepo.findByIdForUpdate(sessionId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phiên điểm danh"));
        if (!scheduleId.equals(session.getScheduleId())) throw new IllegalArgumentException("Mã QR không thuộc buổi học đã chọn. Vui lòng dùng mã của đúng buổi học.");
        if (!"OPEN".equals(session.getStatus())) throw new IllegalArgumentException("Phiên đã đóng, không thể điểm danh");
        var schedule = scheduleRepo.findById(session.getScheduleId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch học"));
        policy.requireAttendance(schedule, session);
        if (!qrToken.equals(session.getQrTokenHash()) || session.getQrExpiresAt() == null
                || !session.getQrExpiresAt().isAfter(java.time.Instant.now())) {
            throw new IllegalArgumentException("Mã điểm danh đã hết hạn hoặc được thay mới. Vui lòng dùng mã đang hiển thị.");
        }
        // 2. Enrollment - docx:5.4 bước 2
        UUID studentId = getCurrentStudentId();
        if (studentId == null) throw new IllegalArgumentException("Không xác định được sinh viên");
        var student = studentRepo.findById(studentId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sinh viên"));
        if (session.isRosterFrozen() ? !recordRepo.existsBySessionIdAndStudentId(sessionId, student.getId()) : !enrollmentRepo.existsByStudentIdAndCourseClassId(student.getId(), session.getCourseClassId())) {
            throw new IllegalArgumentException("Bạn không thuộc lớp học phần này, không thể điểm danh");
        }
        var previous = recordRepo.findBySessionIdAndStudentId(sessionId, student.getId()).orElse(null);
        boolean retry = previous != null && "RETRY".equals(previous.getStatus());
        if (previous != null && Boolean.TRUE.equals(previous.getManualOverride()) && !retry)
            throw new IllegalArgumentException("Giảng viên đã điều chỉnh kết quả điểm danh. Vui lòng liên hệ giảng viên.");
        if (previous != null && !"ABSENT".equals(previous.getStatus()) && !retry)
            throw new IllegalArgumentException("Bạn đã điểm danh rồi");
        if (retry && (imageBase64 == null || imageBase64.isBlank()))
            throw new IllegalArgumentException("Giảng viên yêu cầu điểm danh lại. Vui lòng chụp và gửi ảnh khuôn mặt mới.");
        // 3. GPS - docx:5.4 bước 3 - geofencing room.radius_m
        Double distanceM = null;
        // Resolve room via schedule -> roomId
        Room room = null;
        if (schedule.getRoomId() != null) {
            room = roomRepo.findById(schedule.getRoomId()).orElse(null);
        }
        var gpsResult = gpsService.validate(lat, lng, room, isMockLocation);
        if (room != null && room.getLat() != null && room.getLng() != null) {
            distanceM = gpsResult.getDistanceM();
        }

        // 4. Liveness + 5. Face are mandatory for attendance, including direct API calls.
        if (imageBase64 == null || imageBase64.isBlank())
            throw new IllegalArgumentException("Vui lòng chụp và gửi ảnh khuôn mặt để điểm danh.");
        Double faceConfidence = null;
        Boolean livenessPassed = null;
        byte[] attendanceImage = null;
        if (imageBase64 != null && !imageBase64.isBlank()) {
            attendanceImage = faceService.normalizeAttendanceImage(imageBase64);
            // liveness first
            var liveRes = faceService.livenessByBase64(imageBase64);
            livenessPassed = Boolean.TRUE.equals(liveRes.get("skipped")) ? null : Boolean.TRUE.equals(liveRes.get("passed"));
            // verify face (throws if not matched)
            var verifyRes = faceService.verifyByBase64(imageBase64);
            Object conf = verifyRes.get("confidence");
            faceConfidence = conf instanceof Number n ? n.doubleValue() : null;
        }

        // 6. Check trùng - docx:6
        policy.requireAttendance(schedule, session);
        AttendanceRecord record = previous != null ? previous : AttendanceRecord.builder()
                .id(UUID.randomUUID())
                .sessionId(sessionId)
                .studentId(student.getId())
                .build();
        record.setStatus("PRESENT");
        if (retry) record.setManualOverride(false);
        record.setLat(lat); record.setLng(lng); record.setDistanceM(distanceM);
        record.setFaceConfidence(faceConfidence); record.setLivenessPassed(livenessPassed);
        record.setDeviceInfo(deviceInfo); record.setCreatedAt(java.time.Instant.now());
        record.setCheckedInAt(record.getCreatedAt());
        recordRepo.save(record);
        if (attendanceImage != null) imageRepo.save(AttendanceImage.builder().recordId(record.getId()).imageData(attendanceImage).build());
        if (retry) adjustmentRepo.save(com.aface.attendance.entity.AttendanceAdjustment.builder()
                .id(UUID.randomUUID()).recordId(record.getId()).actorId(null).previousStatus("RETRY").newStatus("PRESENT")
                .reason("Sinh viên điểm danh lại thành công").createdAt(java.time.Instant.now()).build());
        var payload = new java.util.HashMap<String, Object>();
        payload.put("type", "attendance:new");
        payload.put("sessionId", sessionId.toString());
        payload.put("studentId", student.getId().toString());
        payload.put("mssv", student.getMssv());
        payload.put("name", student.getName());
        payload.put("status", record.getStatus());
        payload.put("distanceM", distanceM);
        payload.put("faceConfidence", faceConfidence);
        payload.put("livenessPassed", livenessPassed);
        payload.put("createdAt", record.getCreatedAt().toString());
        events.afterCommit(sessionId, payload);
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
