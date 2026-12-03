package com.aface.attendance.service;

import com.aface.attendance.entity.User;
import com.aface.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import java.io.IOException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;

@Service @RequiredArgsConstructor
public class AttendanceRequestService {
    private final JdbcTemplate jdbc;
    private final StudentRepository students;
    private final ScheduleRepository schedules;
    private final EnrollmentRepository enrollments;
    private final AttendanceSessionRepository sessions;
    private final AttendanceRecordRepository records;
    private final TeacherAccessService access;
    private final AttendanceAdjustmentService adjustments;
    private static final String SELECT = """
        SELECT r.id,r.student_id AS "studentId",r.schedule_id AS "scheduleId",r.session_id AS "sessionId",
          r.type,r.reason,r.status,r.created_at AS "createdAt",r.decided_at AS "decidedAt",
          r.decision_reason AS "decisionReason",r.attachment_name AS "attachmentName",
          s.name AS "studentName",s.mssv,c.code AS "classCode",co.name AS "courseName",
          sc.date,sc.start_tiet AS "startTiet",sc.end_tiet AS "endTiet",sc.course_class_id AS "classId"
        FROM attendance_requests r JOIN students s ON s.id=r.student_id
        JOIN schedules sc ON sc.id=r.schedule_id JOIN course_classes c ON c.id=sc.course_class_id
        JOIN courses co ON co.id=c.course_id
        """;
    private UUID studentId() {
        var a = SecurityContextHolder.getContext().getAuthentication();
        if (a == null || !(a.getPrincipal() instanceof User u) || !"STUDENT".equals(u.getRole()))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không có quyền truy cập");
        return students.findByUserId(u.getId()).or(() -> students.findByMssv(u.getUsername()))
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy hồ sơ sinh viên")).getId();
    }
    private static String required(String text, int max, String label) {
        if (text == null || text.isBlank() || text.trim().length() > max) throw new IllegalArgumentException(label + " là bắt buộc, tối đa " + max + " ký tự");
        return text.trim();
    }
    @Transactional
    public void create(UUID scheduleId, UUID sessionId, String type, String reason, MultipartFile attachment) throws IOException {
        UUID student = studentId();
        if (type == null || !Set.of("LEAVE", "APPEAL").contains(type)) throw new IllegalArgumentException("Loại yêu cầu không hợp lệ");
        var schedule = schedules.findById(scheduleId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy buổi học"));
        if (!enrollments.existsByStudentIdAndCourseClassId(student, schedule.getCourseClassId())) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không thuộc lớp học này");
        if ("LEAVE".equals(type)) {
            if (schedule.getDate().isBefore(LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")))) throw new IllegalArgumentException("Chỉ có thể xin phép cho buổi học hôm nay hoặc trong tương lai");
            sessionId = null;
        } else {
            if (sessionId == null) throw new IllegalArgumentException("Buổi học chưa có kết quả để khiếu nại");
            var session = sessions.findById(sessionId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phiên điểm danh"));
            if (!scheduleId.equals(session.getScheduleId()) || records.findBySessionIdAndStudentId(sessionId, student).isEmpty()) throw new IllegalArgumentException("Không tìm thấy kết quả điểm danh của bạn trong phiên này");
        }
        byte[] bytes = null; String name = null; String contentType = null;
        if (attachment != null && !attachment.isEmpty()) {
            if (attachment.getSize() > 5L * 1024 * 1024) throw new IllegalArgumentException("Minh chứng tối đa 5 MB");
            bytes = attachment.getBytes();
            if (bytes.length >= 5 && new String(bytes, 0, 5, java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF-")) contentType = "application/pdf";
            else if (bytes.length >= 3 && (bytes[0]&255)==255 && (bytes[1]&255)==216 && (bytes[2]&255)==255) contentType = "image/jpeg";
            else if (bytes.length >= 8 && Arrays.equals(Arrays.copyOf(bytes,8), new byte[]{(byte)137,80,78,71,13,10,26,10})) contentType = "image/png";
            else throw new IllegalArgumentException("Minh chứng phải là PDF, JPEG hoặc PNG");
            name = attachment.getOriginalFilename();
            name = name == null ? "minh-chung" : name.replaceAll("[\\\\/\\r\\n\\p{Cntrl}]", "_");
            if (name.length() > 255) name = name.substring(0,255);
        }
        jdbc.update("INSERT INTO attendance_requests(student_id,schedule_id,session_id,type,reason,attachment_name,attachment_type,attachment_data) VALUES (?,?,?,?,?,?,?,?)", student, scheduleId, sessionId, type, required(reason,2000,"Lý do"), name, contentType, bytes);
    }
    @Transactional(readOnly=true)
    public List<Map<String,Object>> studentList() { return jdbc.queryForList(SELECT + " WHERE r.student_id=? ORDER BY r.created_at DESC", studentId()); }
    @Transactional(readOnly=true)
    public List<Map<String,Object>> teacherList() {
        Set<UUID> ids = access.classIds();
        if (ids.isEmpty()) return List.of();
        return jdbc.queryForList(SELECT + " WHERE sc.course_class_id IN (" + String.join(",", Collections.nCopies(ids.size(), "?")) + ") ORDER BY r.created_at DESC", ids.toArray());
    }
    @Transactional
    public void decide(UUID id, boolean approve, String reason, String attendanceStatus) {
        var rows = jdbc.queryForList(SELECT + " WHERE r.id=? FOR UPDATE OF r", id);
        if (rows.isEmpty()) throw new IllegalArgumentException("Không tìm thấy yêu cầu");
        var row = rows.getFirst(); access.requireClass((UUID) row.get("classId"));
        if (!"PENDING".equals(row.get("status"))) throw new IllegalArgumentException("Yêu cầu đã được xử lý");
        String note = required(reason,1000,"Lý do xử lý");
        if (approve && "APPEAL".equals(row.get("type"))) {
            if (!Set.of("PRESENT","LATE","ABSENT").contains(Objects.toString(attendanceStatus,""))) throw new IllegalArgumentException("Chọn kết quả điểm danh sau khi duyệt");
            adjustments.adjust((UUID)row.get("sessionId"), (UUID)row.get("studentId"), attendanceStatus, "Duyệt khiếu nại: " + note);
        }
        jdbc.update("UPDATE attendance_requests SET status=?,decided_at=now(),decided_by=?,decision_reason=? WHERE id=?", approve ? "APPROVED" : "REJECTED",access.currentUser().getId(),note,id);
    }
    public record Attachment(byte[] bytes, String type, String name) {}
    @Transactional(readOnly=true)
    public Attachment attachment(UUID id, boolean teacher) {
        var rows = jdbc.queryForList(SELECT + " WHERE r.id=?", id);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        var row=rows.getFirst();
        if (teacher) access.requireClass((UUID)row.get("classId"));
        else if (!studentId().equals(row.get("studentId"))) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        var data=jdbc.queryForList("SELECT attachment_data,attachment_type,attachment_name FROM attendance_requests WHERE id=?",id).getFirst();
        if (data.get("attachment_data") == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return new Attachment((byte[])data.get("attachment_data"),(String)data.get("attachment_type"),(String)data.get("attachment_name"));
    }
}
