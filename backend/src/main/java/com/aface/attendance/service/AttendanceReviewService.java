package com.aface.attendance.service;

import com.aface.attendance.entity.AttendanceImage;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;

@Service
@RequiredArgsConstructor
public class AttendanceReviewService {
    private final JdbcTemplate jdbc;
    private final AttendanceSessionRepository sessions;
    private final StudentRepository students;
    private final AttendanceRecordRepository records;
    private final AttendanceImageRepository images;
    private final TeacherAccessService access;
    private final AttendanceAdjustmentService adjustments;
    private final AttendanceEventPublisher events;

    // Called in the attendance transaction with the session row locked.
    public Map<String,Object> submit(UUID sessionId, UUID studentId, byte[] image, double confidence) {
        UUID id = UUID.randomUUID();
        String reason = "Video khớp hồ sơ nhưng chưa đủ điều kiện tự động xác thực người thật. Cần giảng viên kiểm tra.";
        jdbc.update("""
            INSERT INTO attendance_video_reviews(id,session_id,student_id,status,reason,image_data,confidence)
            VALUES (?,?,?,'PENDING',?,?,?)
            ON CONFLICT(session_id,student_id) DO UPDATE SET id=excluded.id,status='PENDING',reason=excluded.reason,
            image_data=excluded.image_data,confidence=excluded.confidence,created_at=CURRENT_TIMESTAMP,
            decided_at=NULL,decided_by=NULL,decision_reason=NULL
            """, id, sessionId, studentId, reason, image, confidence);
        events.afterCommit(sessionId, Map.of("type","attendance:review","sessionId",sessionId.toString()));
        return Map.of("sessionId",sessionId,"status","REVIEW","message","Đã gửi yêu cầu kiểm tra cho giảng viên. Chưa ghi nhận có mặt.");
    }

    public void clearPending(UUID sessionId, UUID studentId) {
        jdbc.update("UPDATE attendance_video_reviews SET status='REJECTED', decided_at=CURRENT_TIMESTAMP, decision_reason='Đã thay thế bằng lượt quét thành công' WHERE session_id=? AND student_id=? AND status='PENDING'", sessionId, studentId);
    }

    public boolean pending(UUID sessionId, UUID studentId) {
        return Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM attendance_video_reviews WHERE session_id=? AND student_id=? AND status='PENDING')", Boolean.class, sessionId, studentId));
    }

    @Transactional(readOnly=true)
    public List<Map<String,Object>> listTeacher(UUID sessionId) {
        requireSession(sessionId);
        return jdbc.queryForList("""
            SELECT r.id,r.student_id AS "studentId",s.mssv,s.name,r.status,r.reason,
                   r.created_at AS "createdAt",r.decision_reason AS "decisionReason"
            FROM attendance_video_reviews r JOIN students s ON s.id=r.student_id
            WHERE r.session_id=? ORDER BY (r.status='PENDING') DESC,r.created_at DESC
            """,sessionId);
    }

    @Transactional(readOnly=true)
    public List<Map<String,Object>> listStudent(UUID scheduleId) {
        var auth=SecurityContextHolder.getContext().getAuthentication();
        if (auth==null || !(auth.getPrincipal() instanceof User user)) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        var student=students.findByUserId(user.getId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
        return jdbc.queryForList("""
            SELECT r.id,r.status,r.reason,r.created_at AS "createdAt",r.decision_reason AS "decisionReason"
            FROM attendance_video_reviews r JOIN attendance_sessions a ON a.id=r.session_id
            WHERE r.student_id=? AND a.schedule_id=? ORDER BY r.created_at DESC
            """,student.getId(),scheduleId);
    }

    private UUID sessionFor(UUID id) {
        var result=jdbc.query("SELECT session_id FROM attendance_video_reviews WHERE id=?",(rs,row)->rs.getObject(1,UUID.class),id);
        if(result.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Không tìm thấy yêu cầu kiểm tra");
        return result.getFirst();
    }

    private void requireSession(UUID sessionId) {
        var session=sessions.findById(sessionId).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
        access.requireClass(session.getCourseClassId());
    }

    @Transactional(readOnly=true)
    public byte[] image(UUID id) {
        requireSession(sessionFor(id));
        return jdbc.queryForObject("SELECT image_data FROM attendance_video_reviews WHERE id=?",byte[].class,id);
    }

    @Transactional
    public void decide(UUID id, String decision, String reason) {
        if (!Set.of("APPROVE","REJECT").contains(decision==null?"":decision)) throw new IllegalArgumentException("Quyết định không hợp lệ");
        String note=reason==null?"":reason.trim();
        if(note.isEmpty()||note.length()>1000) throw new IllegalArgumentException("Nhập lý do kiểm tra, tối đa 1000 ký tự");
        UUID sessionId=sessionFor(id);
        var session=sessions.findByIdForUpdate(sessionId).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
        access.requireClass(session.getCourseClassId());
        Map<String,Object> review;
        try {
            review=jdbc.queryForMap("SELECT * FROM attendance_video_reviews WHERE id=? FOR UPDATE",id);
        } catch (org.springframework.dao.EmptyResultDataAccessException replaced) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Yêu cầu đã được thay thế. Vui lòng tải lại ảnh mới.");
        }
        if(!"PENDING".equals(review.get("status"))) throw new ResponseStatusException(HttpStatus.CONFLICT,"Yêu cầu đã được xử lý. Vui lòng tải lại.");
        UUID studentId=(UUID) review.get("student_id");
        var existing=records.findBySessionIdAndStudentId(sessionId,studentId).orElse(null);
        Instant submitted=((Timestamp) review.get("created_at")).toInstant();
        if(existing!=null && existing.getManualUpdatedAt()!=null && existing.getManualUpdatedAt().isAfter(submitted))
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Kết quả đã được giảng viên điều chỉnh sau khi gửi yêu cầu. Vui lòng kiểm tra lại.");
        adjustments.adjust(sessionId,studentId,"APPROVE".equals(decision)?"PRESENT":"ABSENT",note);
        var record=records.findBySessionIdAndStudentId(sessionId,studentId).orElseThrow();
        images.save(AttendanceImage.builder().recordId(record.getId()).imageData((byte[]) review.get("image_data")).build());
        jdbc.update("UPDATE attendance_video_reviews SET status=?,decided_at=?,decided_by=?,decision_reason=? WHERE id=?",
            "APPROVE".equals(decision)?"APPROVED":"REJECTED",Timestamp.from(Instant.now()),access.currentUser().getId(),note,id);
    }
}
