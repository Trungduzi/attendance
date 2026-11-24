package com.aface.attendance.service;

import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;

@Service @RequiredArgsConstructor @Transactional
public class UniversityService {
    private final AcademicTermRepository terms;
    private final CourseClassRepository classes;
    private final CourseRepository courses;
    private final TeacherRepository teachers;
    private final StudentRepository students;
    private final EnrollmentRepository enrollments;
    private final AttendanceSessionRepository sessions;
    private final ScheduleRepository schedules;
    private final TeacherAccessService access;
    private final NamedParameterJdbcTemplate jdbc;

    public record TermInput(String academicYear, String name, LocalDate startDate, LocalDate endDate) {}
    public record ClassInput(UUID termId, String code, String courseCode, String courseName,
                             UUID teacherId, Integer capacity, Integer warningPercent, Boolean archived) {}
    public record EnrollmentInput(List<String> mssvs, String studyType) {}

    public AcademicTerm createTerm(TermInput input) {
        String year = required(input.academicYear(), 30, "Năm học");
        String name = required(input.name(), 80, "Tên học kỳ");
        validateDates(input.startDate(), input.endDate());
        if (terms.existsByAcademicYearAndName(year, name)) throw new IllegalArgumentException("Học kỳ đã tồn tại trong năm học này");
        return terms.save(AcademicTerm.builder().academicYear(year).name(name).startDate(input.startDate()).endDate(input.endDate()).build());
    }

    public AcademicTerm closeTerm(UUID id, boolean closed) {
        var term = terms.findByIdForUpdate(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy học kỳ"));
        long open = jdbc.queryForObject("select count(*) from attendance_sessions s join course_classes c on c.id=s.course_class_id where c.term_id=:id and s.status='OPEN'", Map.of("id", id), Long.class);
        if (closed && open > 0) throw new IllegalArgumentException("Hãy kết thúc các phiên đang mở trước khi khóa học kỳ");
        term.setClosed(closed);
        audit(null, closed ? "TERM_CLOSED" : "TERM_REOPENED", term.getAcademicYear() + " · " + term.getName());
        return terms.save(term);
    }

    public AcademicTerm updateTerm(UUID id, TermInput input) {
        var term = requireTerm(id);
        String year = required(input.academicYear(),30,"Năm học"), name = required(input.name(),80,"Tên học kỳ");
        validateDates(input.startDate(),input.endDate());
        if ((!year.equals(term.getAcademicYear()) || !name.equals(term.getName())) && terms.existsByAcademicYearAndName(year,name))
            throw new IllegalArgumentException("Học kỳ đã tồn tại trong năm học này");
        long outside = jdbc.queryForObject("select count(*) from schedules s join course_classes c on c.id=s.course_class_id where c.term_id=:id and (s.date<:start or s.date>:end)",Map.of("id",id,"start",input.startDate(),"end",input.endDate()),Long.class);
        if (outside>0) throw new IllegalArgumentException("Thời gian mới không bao phủ hết lịch học đã có của học kỳ");
        audit(null,"TERM_UPDATED",term.getAcademicYear()+" · "+term.getName()+" → "+year+" · "+name);
        term.setAcademicYear(year);term.setName(name);term.setStartDate(input.startDate());term.setEndDate(input.endDate());
        return terms.save(term);
    }

    public AcademicTerm requireTerm(UUID id) {
        if (id == null) return null; // Explicit legacy bucket for existing imports.
        var term = terms.findByIdForUpdate(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy học kỳ"));
        if (term.isClosed()) throw new IllegalArgumentException("Học kỳ đã khóa. Mở khóa trước khi thay đổi lớp hoặc đăng ký học");
        return term;
    }

    public CourseClass requireMutableClass(UUID id) {
        var existing = classes.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp học phần"));
        requireTerm(existing.getTermId());
        var cc = classes.findByIdForUpdate(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp học phần"));
        if (cc.isArchived()) throw new IllegalArgumentException("Lớp đã lưu trữ. Khôi phục lớp trước khi thay đổi");
        return cc;
    }

    public void requireCanOpen(UUID id) { requireMutableClass(id); }
    public boolean canAutoOpen(UUID id) {
        var existing = classes.findById(id).orElse(null);
        if (existing == null) return false;
        if (existing.getTermId() != null && terms.findByIdForUpdate(existing.getTermId()).filter(t -> !t.isClosed()).isEmpty()) return false;
        var cc = classes.findByIdForUpdate(id).orElse(null);
        if (cc == null || cc.isArchived()) return false;
        return true;
    }

    public void requireScheduleTerm(UUID termId, LocalDate date) {
        var term = requireTerm(termId);
        if (term != null && (date == null || date.isBefore(term.getStartDate()) || date.isAfter(term.getEndDate())))
            throw new IllegalArgumentException("Ngày học phải nằm trong thời gian của học kỳ đã chọn");
    }

    public CourseClass saveClass(UUID id, ClassInput input) {
        var cc = id == null ? new CourseClass() : classes.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp"));
        requireTerm(cc.getTermId());
        if (input.termId() == null) throw new IllegalArgumentException("Vui lòng chọn năm học và học kỳ cho lớp");
        var term = requireTerm(input.termId());
        if (id != null) cc = classes.findByIdForUpdate(id).orElseThrow();
        var code = required(input.code(), 50, "Mã lớp học phần");
        var duplicate = classes.findByCodeAndTermId(code, input.termId());
        if (duplicate.isPresent() && !duplicate.get().getId().equals(id)) throw new IllegalArgumentException("Mã lớp đã tồn tại trong học kỳ này");
        if (id != null && cc.getTermId() != null && !cc.getTermId().equals(input.termId()))
            throw new IllegalArgumentException("Mỗi lớp thuộc một học kỳ. Hãy mở lớp mới cho học kỳ khác để giữ lịch sử");
        if (id != null && schedules.findByCourseClassId(id).stream().anyMatch(s -> s.getDate().isBefore(term.getStartDate()) || s.getDate().isAfter(term.getEndDate())))
            throw new IllegalArgumentException("Có lịch học ngoài thời gian học kỳ. Chọn học kỳ bao phủ đầy đủ lịch của lớp");
        String courseCode = required(input.courseCode(), 50, "Mã học phần");
        Course course = courses.findByCode(courseCode).orElse(null);
        if (course == null) course = courses.save(Course.builder().code(courseCode).name(required(input.courseName(), 255, "Tên học phần")).build());
        if (id != null && !Objects.equals(cc.getCourseId(), course.getId())) throw new IllegalArgumentException("Không đổi học phần của lớp đã tạo. Hãy tạo lớp mới");
        if (input.teacherId() != null && !teachers.existsById(input.teacherId())) throw new IllegalArgumentException("Không tìm thấy giảng viên");
        if (input.capacity() != null && (input.capacity() < 1 || input.capacity() > 10000)) throw new IllegalArgumentException("Sức chứa phải từ 1 đến 10.000");
        if (id != null && input.capacity() != null && enrollments.findByCourseClassId(id).size() > input.capacity()) throw new IllegalArgumentException("Sức chứa không được nhỏ hơn sĩ số hiện tại");
        int warning = input.warningPercent() == null ? 20 : input.warningPercent();
        if (warning < 1 || warning > 100) throw new IllegalArgumentException("Ngưỡng cảnh báo phải từ 1 đến 100%");
        if (Boolean.TRUE.equals(input.archived()) && id != null) requireNoOpenSession(id);
        cc.setTermId(input.termId()); cc.setCode(code); cc.setCourseId(course.getId()); cc.setTeacherId(input.teacherId());
        cc.setCapacity(input.capacity()); cc.setWarningPercent(warning); cc.setArchived(Boolean.TRUE.equals(input.archived()));
        cc = classes.saveAndFlush(cc);
        audit(cc.getId(), id == null ? "CLASS_CREATED" : "CLASS_UPDATED", code + " · " + term.getAcademicYear() + " · " + term.getName());
        return cc;
    }

    public Map<String, Object> enroll(UUID classId, EnrollmentInput input) {
        var cc = requireMutableClass(classId);
        requireNoOpenSession(classId);
        // Read before mutating managed withdrawn enrollments: a later JPQL query may auto-flush them.
        int activeCount = enrollments.findByCourseClassId(classId).size();
        String type = input.studyType() == null ? "REGULAR" : input.studyType();
        if (!Set.of("REGULAR", "RETAKE", "IMPROVEMENT").contains(type)) throw new IllegalArgumentException("Loại đăng ký không hợp lệ");
        if (input.mssvs() == null || input.mssvs().isEmpty() || input.mssvs().size() > 1000) throw new IllegalArgumentException("Nhập từ 1 đến 1.000 MSSV mỗi lần");
        var codes = new LinkedHashSet<String>();
        for (var code : input.mssvs()) codes.add(required(code, 20, "MSSV"));
        var newEnrollments = new ArrayList<Enrollment>();
        int skipped = 0;
        for (var code : codes) {
            var student = students.findByMssv(code).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sinh viên " + code + ". Nhập hồ sơ sinh viên trước"));
            var enrollment = enrollments.findById(new EnrollmentId(student.getId(), classId)).orElse(null);
            if (enrollment != null && "ACTIVE".equals(enrollment.getStatus())) { skipped++; continue; }
            if (enrollment == null) enrollment = Enrollment.builder().studentId(student.getId()).courseClassId(classId).build();
            enrollment.setStatus("ACTIVE"); enrollment.setStudyType(type); enrollment.setWithdrawnAt(null); enrollment.setWithdrawalReason(null);
            newEnrollments.add(enrollment);
        }
        if (cc.getCapacity() != null && activeCount + newEnrollments.size() > cc.getCapacity())
            throw new IllegalArgumentException("Đăng ký vượt sức chứa của lớp. Điều chỉnh sức chứa trước khi thêm sinh viên");
        enrollments.saveAll(newEnrollments);
        if (!newEnrollments.isEmpty()) audit(classId, "ENROLLMENT_ADDED", type + " · " + String.join(", ", codes));
        return Map.of("created", newEnrollments.size(), "skipped", skipped);
    }

    public void withdraw(UUID classId, UUID studentId, String reason) {
        requireMutableClass(classId); requireNoOpenSession(classId);
        reason = required(reason, 1000, "Lý do rút đăng ký");
        var e = enrollments.findById(new EnrollmentId(studentId, classId)).orElseThrow(() -> new IllegalArgumentException("Sinh viên chưa đăng ký lớp"));
        if ("WITHDRAWN".equals(e.getStatus())) throw new IllegalArgumentException("Đăng ký này đã được rút");
        e.setStatus("WITHDRAWN"); e.setWithdrawnAt(Instant.now()); e.setWithdrawalReason(reason); enrollments.save(e);
        audit(classId, "ENROLLMENT_WITHDRAWN", students.findById(studentId).orElseThrow().getMssv() + " · " + reason);
    }

    private void requireNoOpenSession(UUID id) {
        if (sessions.findByCourseClassId(id).stream().anyMatch(s -> "OPEN".equals(s.getStatus())))
            throw new IllegalArgumentException("Lớp đang có phiên điểm danh mở. Kết thúc phiên trước khi thay đổi danh sách");
    }

    private void audit(UUID id, String action, String details) {
        var params = new HashMap<String, Object>();
        params.put("classId", id); params.put("actor", access.currentUser().getId()); params.put("action", action); params.put("details", details);
        jdbc.update("insert into academic_audit(class_id, actor_id, action, details) values (:classId,:actor,:action,:details)", params);
    }
    static String required(String value, int max, String label) {
        if (value == null || value.isBlank() || value.trim().length() > max) throw new IllegalArgumentException(label + " là bắt buộc, tối đa " + max + " ký tự");
        return value.trim();
    }
    static void validateDates(LocalDate start, LocalDate end) {
        if (start == null || end == null || end.isBefore(start) || end.isAfter(start.plusYears(2))) throw new IllegalArgumentException("Khoảng ngày học kỳ không hợp lệ (tối đa 2 năm)");
    }
}
