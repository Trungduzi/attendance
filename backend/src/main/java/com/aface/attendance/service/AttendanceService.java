package com.aface.attendance.service;

import com.aface.attendance.entity.AttendanceRecord;
import com.aface.attendance.entity.AttendanceImage;
import com.aface.attendance.entity.Room;
import com.aface.attendance.entity.User;
import com.aface.attendance.entity.AttendanceSession;
import com.aface.attendance.entity.Schedule;
import com.aface.attendance.entity.Student;
import jakarta.persistence.EntityManager;
import com.aface.attendance.repository.*;
import com.aface.attendance.util.QrTokenUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Map;
import java.util.List;
import java.util.UUID;
import java.util.Objects;
import java.time.Instant;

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
    private final AttendanceReviewService reviews;
    private final PlatformTransactionManager transactionManager;
    private final EntityManager entityManager;

    @Transactional(readOnly = true)
    public Map<String, Object> validateQr(UUID scheduleId, String qrToken) {
        if (scheduleId == null || qrToken == null || qrToken.isBlank())
            throw new IllegalArgumentException("Vui lòng chọn buổi học và cung cấp mã điểm danh.");
        UUID sessionId;
        try { sessionId = qrTokenUtil.validateAndGetSessionId(qrToken); }
        catch (Exception e) { throw new IllegalArgumentException("Mã điểm danh không hợp lệ hoặc đã hết hạn. Vui lòng quét lại."); }
        var session = sessionRepo.findById(sessionId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phiên điểm danh."));
        if (!scheduleId.equals(session.getScheduleId())) throw new IllegalArgumentException("Mã QR không thuộc buổi học đã chọn.");
        if (!"OPEN".equals(session.getStatus())) throw new IllegalArgumentException("Phiên điểm danh đã đóng.");
        var schedule = scheduleRepo.findById(scheduleId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch học."));
        policy.requireAttendance(schedule, session);
        if (!qrToken.equals(session.getQrTokenHash()) || session.getQrExpiresAt() == null || !session.getQrExpiresAt().isAfter(java.time.Instant.now()))
            throw new IllegalArgumentException("Mã điểm danh đã hết hạn hoặc đã được thay đổi. Vui lòng quét lại.");
        UUID studentId = getCurrentStudentId();
        if (studentId == null || !(session.isRosterFrozen() ? recordRepo.existsBySessionIdAndStudentId(sessionId, studentId) : enrollmentRepo.existsByStudentIdAndCourseClassId(studentId, session.getCourseClassId())))
            throw new IllegalArgumentException("Bạn không thuộc lớp học phần này.");
        var previous = recordRepo.findBySessionIdAndStudentId(sessionId, studentId).orElse(null);
        if(reviews.pending(sessionId,studentId)) throw new IllegalArgumentException("Yêu cầu đang chờ giảng viên kiểm tra. Vui lòng chờ kết quả.");
        if (previous != null && !"RETRY".equals(previous.getStatus())) {
            if (Boolean.TRUE.equals(previous.getManualOverride()))
                throw new IllegalArgumentException("Giảng viên đã điều chỉnh kết quả điểm danh. Vui lòng liên hệ giảng viên.");
            if (!"ABSENT".equals(previous.getStatus())) throw new IllegalArgumentException("Bạn đã điểm danh rồi.");
        }
        return Map.of("valid", true, "expiresAt", session.getQrExpiresAt(), "sessionId", sessionId);
    }

    @Transactional
    public Map<String, Object> check(UUID scheduleId, String qrToken, Double lat, Double lng, String deviceInfo, Boolean isMockLocation, String imageBase64) {
        return checkInternal(scheduleId, qrToken, null, lat, lng, deviceInfo, isMockLocation, imageBase64, null, null);
    }

    @Transactional
    public Map<String, Object> checkScan(UUID scheduleId, UUID sessionId, Double lat, Double lng, String deviceInfo, Boolean isMockLocation, List<String> frames) {
        if (frames == null || frames.size() < 3 || frames.size() > 5 || frames.stream().anyMatch(frame -> frame == null || frame.isBlank() || frame.length() > 1500000)
                || frames.stream().distinct().count() < 3)
            throw new IllegalArgumentException("Không nhận được chuỗi ảnh hợp lệ. Vui lòng quét lại.");
        return checkInternal(scheduleId, null, sessionId, lat, lng, deviceInfo, isMockLocation, frames.get(frames.size() / 2), frames, null);
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public Map<String,Object> checkVideo(UUID scheduleId,UUID sessionId,Double lat,Double lng,String deviceInfo,Boolean isMockLocation,org.springframework.web.multipart.MultipartFile video) {
        if(video==null||video.isEmpty()||video.getSize()>6*1024*1024) throw new IllegalArgumentException("Video trống hoặc vượt 6 MB");
        var preflight = transaction(true).execute(status -> {
            // OpenEntityManagerInView can retain entities between transactions in one request.
            entityManager.clear();
            try {
                var context = validateAttempt(scheduleId, null, sessionId, lat, lng, isMockLocation, false);
                return snapshot(context);
            } finally {
                entityManager.clear();
            }
        });
        // Network/model work must not hold the class session lock or a database transaction.
        var verified = faceService.verifyVideo(video);
        return transaction(false).execute(status -> {
            entityManager.clear();
            var context = validateAttempt(scheduleId, null, sessionId, lat, lng, isMockLocation, true);
            if (!Objects.equals(preflight, snapshot(context)))
                throw new IllegalArgumentException("Phiên hoặc yêu cầu điểm danh đã thay đổi trong lúc xác thực. Vui lòng quét lại.");
            return finishAttempt(context, lat, lng, deviceInfo, null, null, verified);
        });
    }

    private TransactionTemplate transaction(boolean readOnly) {
        var transaction = new TransactionTemplate(transactionManager);
        transaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        transaction.setReadOnly(readOnly);
        return transaction;
    }

    private record AttendanceContext(AttendanceSession session, Schedule schedule, Student student,
                                     AttendanceRecord previous, Double distanceM) {}
    private record VideoAttempt(UUID studentId, Instant manualUpdatedAt, int reopenCount, Instant reopenedAt) {}

    private VideoAttempt snapshot(AttendanceContext context) {
        return new VideoAttempt(context.student().getId(), context.previous() == null ? null : context.previous().getManualUpdatedAt(),
                context.session().getReopenCount(), context.session().getReopenedAt());
    }

    private Map<String, Object> checkInternal(UUID scheduleId, String qrToken, UUID authorizedSessionId, Double lat, Double lng, String deviceInfo, Boolean isMockLocation, String imageBase64, List<String> frames, org.springframework.web.multipart.MultipartFile unusedVideo) {
        var context = validateAttempt(scheduleId, qrToken, authorizedSessionId, lat, lng, isMockLocation, true);
        return finishAttempt(context, lat, lng, deviceInfo, imageBase64, frames, null);
    }

    private AttendanceContext validateAttempt(UUID scheduleId, String qrToken, UUID authorizedSessionId,
            Double lat, Double lng, Boolean isMockLocation, boolean lockSession) {
        if (scheduleId == null) throw new IllegalArgumentException("Vui lòng chọn buổi học trước khi điểm danh");
        // 1. QR/Session - docx:5.4 bước 1
        UUID sessionId = authorizedSessionId;
        if (sessionId == null) {
            try { sessionId = qrTokenUtil.validateAndGetSessionId(qrToken); }
            catch (Exception e) { throw new IllegalArgumentException("QR không hợp lệ hoặc hết hạn: " + e.getMessage()); }
        }
        var session = (lockSession ? sessionRepo.findByIdForUpdate(sessionId) : sessionRepo.findById(sessionId))
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phiên điểm danh"));
        if (!scheduleId.equals(session.getScheduleId())) throw new IllegalArgumentException("Mã QR không thuộc buổi học đã chọn. Vui lòng dùng mã của đúng buổi học.");
        if (!"OPEN".equals(session.getStatus())) throw new IllegalArgumentException("Phiên đã đóng, không thể điểm danh");
        var schedule = scheduleRepo.findById(session.getScheduleId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch học"));
        policy.requireAttendance(schedule, session);
        if (authorizedSessionId == null && (!qrToken.equals(session.getQrTokenHash()) || session.getQrExpiresAt() == null
                || !session.getQrExpiresAt().isAfter(java.time.Instant.now()))) {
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
        if(reviews.pending(sessionId,studentId)) throw new IllegalArgumentException("Yêu cầu đang chờ giảng viên kiểm tra.");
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

        return new AttendanceContext(session, schedule, student, previous, distanceM);
    }

    private Map<String, Object> finishAttempt(AttendanceContext context, Double lat, Double lng, String deviceInfo,
            String imageBase64, List<String> frames, Map<String, Object> verifiedVideo) {
        var session = context.session();
        var sessionId = session.getId();
        var schedule = context.schedule();
        var student = context.student();
        var studentId = student.getId();
        var previous = context.previous();
        var distanceM = context.distanceM();
        boolean retry = previous != null && "RETRY".equals(previous.getStatus());
        if (verifiedVideo == null && retry && (imageBase64 == null || imageBase64.isBlank()))
            throw new IllegalArgumentException("Giảng viên yêu cầu điểm danh lại. Vui lòng chụp và gửi ảnh khuôn mặt mới.");

        // 4. Liveness + 5. Face are mandatory for attendance, including direct API calls.
        if (verifiedVideo == null && (imageBase64 == null || imageBase64.isBlank()))
            throw new IllegalArgumentException("Vui lòng chụp và gửi ảnh khuôn mặt để điểm danh.");
        Double faceConfidence = null;
        Boolean livenessPassed = null;
        byte[] attendanceImage = null;
        if(verifiedVideo != null) {
            var verified=verifiedVideo;
            policy.requireAttendance(schedule,session);
            attendanceImage=(byte[])verified.get("image");
            faceConfidence=((Number)verified.get("confidence")).doubleValue();
            if(Boolean.TRUE.equals(verified.get("reviewRequired"))) return reviews.submit(sessionId,studentId,attendanceImage,faceConfidence);
            if(!Boolean.TRUE.equals(verified.get("passed"))) throw new IllegalArgumentException("Chưa xác thực được video");
            livenessPassed=true;
        } else if (imageBase64 != null && !imageBase64.isBlank()) {
            attendanceImage = faceService.normalizeAttendanceImage(imageBase64);
            // liveness first
            if (frames != null) {
                var result = faceService.verifySequence(frames);
                livenessPassed = true;
                faceConfidence = ((Number) result.get("confidence")).doubleValue();
            } else {
                var liveRes = faceService.livenessByBase64(imageBase64);
                livenessPassed = Boolean.TRUE.equals(liveRes.get("skipped")) ? null : Boolean.TRUE.equals(liveRes.get("passed"));
                var verifyRes = faceService.verifyByBase64(imageBase64);
                Object conf = verifyRes.get("confidence");
                faceConfidence = conf instanceof Number n ? n.doubleValue() : null;
            }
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
