package com.aface.attendance.service;

import com.aface.attendance.entity.AttendanceRecord;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.*;
import com.aface.attendance.util.QrTokenUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AttendanceService {

    private final AttendanceSessionRepository sessionRepo;
    private final AttendanceRecordRepository recordRepo;
    private final StudentRepository studentRepo;
    private final EnrollmentRepository enrollmentRepo;
    private final QrTokenUtil qrTokenUtil;

    @Transactional
    public Map<String, Object> check(String qrToken, Double lat, Double lng, String deviceInfo) {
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
        // 6. Check trùng - docx:6
        if (recordRepo.existsBySessionIdAndStudentId(sessionId, student.getId())) {
            throw new IllegalArgumentException("Bạn đã điểm danh rồi");
        }
        // 3. GPS, 4. Liveness, 5. Face sẽ làm Phase 7-8, hiện tại bỏ qua, chỉ lưu lat/lng nếu có
        AttendanceRecord record = AttendanceRecord.builder()
                .id(UUID.randomUUID())
                .sessionId(sessionId)
                .studentId(student.getId())
                .status("PRESENT")
                .lat(lat)
                .lng(lng)
                .deviceInfo(deviceInfo)
                .build();
        recordRepo.save(record);
        return Map.of("sessionId", sessionId.toString(), "studentId", student.getId().toString(), "status", "PRESENT", "message", "Điểm danh thành công");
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
