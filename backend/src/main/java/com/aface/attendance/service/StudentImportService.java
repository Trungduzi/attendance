package com.aface.attendance.service;

import com.aface.attendance.dto.request.StudentImportConfirmRequest;
import com.aface.attendance.dto.response.StudentImportPreviewResponse;
import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.apache.poi.ss.usermodel.*;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.InputStream;
import java.util.*;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class StudentImportService {

    private final CourseRepository courses;
    private final CourseClassRepository classes;
    private final EnrollmentRepository enrollments;
    private final UniversityService university;
    private final StudentRepository studentRepository;
    private final UserRepository userRepository;
    private final ImportHistoryRepository historyRepo;
    private final ImportHistoryDetailRepository detailRepo;
    private final PasswordEncoder passwordEncoder;
    private final ObjectMapper objectMapper;

    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+$");

    public record QuickImport(UUID termId, String courseCode, String courseName, String classCode) {
        boolean enabled() { return termId != null; }

        boolean selectedClass() { return classCode != null; }

        void validateSelection(boolean course) {
            if (!selectedClass()) return;
            if (!course || !enabled() || classCode.isBlank() || classCode.trim().length() > 50)
                throw new IllegalArgumentException("Chọn học kỳ và nhập mã lớp học phần");
            requireCourseInfo();
        }

        void requireCourseInfo() {
            if (courseCode == null || courseCode.isBlank() || courseCode.trim().length() > 50
                    || courseName == null || courseName.isBlank() || courseName.trim().length() > 255)
                throw new IllegalArgumentException("Nhập mã và tên học phần cho các lớp mới");
        }
    }

    public StudentImportPreviewResponse preview(MultipartFile file, boolean course, QuickImport quick) {
        quick.validateSelection(course);
        if (!course && quick.enabled()) throw new IllegalArgumentException("Học kỳ chỉ áp dụng cho lớp học phần");
        if (quick.enabled()) university.requireTerm(quick.termId());
        try (InputStream is = file.getInputStream(); Workbook wb = WorkbookFactory.create(is)) {
            Sheet sheet = wb.getSheetAt(0);
            if (quick.selectedClass() && sheet.getRow(0) != null && !getCellString(sheet.getRow(0).getCell(4)).isBlank())
                throw new IllegalArgumentException("Tệp sinh viên lớp học phần cần 4 cột: MSSV | Họ tên | Khóa | Email");
            List<StudentImportPreviewResponse.RowPreview> previews = new ArrayList<>();
            Set<String> seenMssv = new HashSet<>();
            int total = 0;
            // header row 0: MSSV | Họ tên | Lớp | Khóa | Email
            for (int i = 1; i <= sheet.getLastRowNum(); i++) {
                Row row = sheet.getRow(i);
                if (row == null || isEmptyRow(row)) continue;
                total++;
                String mssv = getCellString(row.getCell(0));
                String name = getCellString(row.getCell(1));
                String className = quick.selectedClass() ? quick.classCode().trim() : getCellString(row.getCell(2));
                String courseYear = getCellString(row.getCell(quick.selectedClass() ? 2 : 3));
                String email = getCellString(row.getCell(quick.selectedClass() ? 3 : 4));

                List<String> errors = new ArrayList<>();
                if (mssv.isBlank()) errors.add("Thiếu MSSV");
                else if (!course && !seenMssv.add(mssv)) errors.add("Trùng MSSV trong file");
                String skipReason = null;
                boolean newClass = false;
                if (className.isBlank()) errors.add(course ? "Thiếu lớp học phần" : "Thiếu lớp hành chính");
                else if (course) {
                    try {
                        var target = courseClass(className, quick);
                        newClass = target == null;
                        if (target != null && studentRepository.findByMssv(mssv)
                                .filter(s -> enrollments.existsByStudentIdAndCourseClassId(s.getId(), target.getId())).isPresent())
                            skipReason = "Đã có trong lớp";
                    }
                    catch (IllegalArgumentException e) { errors.add(e.getMessage()); }
                }
                if (name.isBlank()) errors.add("Thiếu Họ tên");
                if (!email.isBlank() && !EMAIL_PATTERN.matcher(email).matches()) errors.add("Email sai định dạng");
                if (!mssv.isBlank() && !mssv.matches("^[A-Za-z0-9_-]{1,20}$")) errors.add("MSSV sai định dạng");

                if (course && skipReason == null && errors.isEmpty() && !seenMssv.add(mssv + ":" + className))
                    skipReason = "Trùng dòng trong tệp";
                if (skipReason != null) errors.clear();
                previews.add(StudentImportPreviewResponse.RowPreview.builder()
                        .rowNum(i + 1)
                        .mssv(mssv)
                        .name(name)
                        .className(className)
                        .courseYear(courseYear)
                        .email(email)
                        .errors(errors)
                        .newClass(newClass)
                        .skipReason(skipReason)
                        .valid(errors.isEmpty() && skipReason == null)
                        .build());
            }
            int valid = (int) previews.stream().filter(StudentImportPreviewResponse.RowPreview::isValid).count();
            return StudentImportPreviewResponse.builder()
                    .totalRows(total)
                    .validRows(valid)
                    .errorRows((int) previews.stream().filter(r -> !r.getErrors().isEmpty()).count())
                    .preview(previews)
                    .build();
        } catch (Exception e) {
            throw new IllegalArgumentException("Không đọc được file Excel: " + e.getMessage(), e);
        }
    }

    @Transactional
    public Map<String, Object> confirm(StudentImportConfirmRequest req, String filename, boolean course, QuickImport quick) {
        quick.validateSelection(course);
        if (!course && quick.enabled()) throw new IllegalArgumentException("Học kỳ chỉ áp dụng cho lớp học phần");
        if (quick.enabled()) university.requireTerm(quick.termId());
        UUID historyId = UUID.randomUUID();
        UUID actor = getCurrentUserId();
        ImportHistory history = ImportHistory.builder()
                .id(historyId).type("STUDENT").filename(filename)
                .totalRows(req.getRows().size()).createdCount(0).updatedCount(0).errorCount(0).status("COMPLETED").createdBy(actor).createdAt(java.time.Instant.now()).build();
        historyRepo.save(history);

        int created = 0, updated = 0, skipped = 0;
        List<ImportHistoryDetail> details = new ArrayList<>();
        for (int idx = 0; idx < req.getRows().size(); idx++) {
            var row = req.getRows().get(idx);
            String mssv = row.getMssv() != null ? row.getMssv().trim() : "";
            if (mssv.isBlank()) continue;
            try {
                if (!quick.selectedClass() && (row.getClassName() == null || row.getClassName().isBlank())) throw new IllegalArgumentException("Thiếu lớp");
                String code = quick.selectedClass() ? quick.classCode().trim() : row.getClassName().trim();
                CourseClass target = course ? courseClass(code, quick) : null;
                boolean newClass = course && target == null;
                if (newClass) {
                    quick.requireCourseInfo();
                    target = university.saveClass(null, new UniversityService.ClassInput(quick.termId(), code,
                            quick.courseCode().trim(), quick.courseName().trim(), null, null, null));
                }
                String dataJson = objectMapper.writeValueAsString(row);
                Optional<Student> existing = studentRepository.findByMssv(mssv);
                if (existing.isPresent()) {
                    Student s = existing.get();
                    if (course && enrollments.existsByStudentIdAndCourseClassId(s.getId(), target.getId())) {
                        skipped++;
                        continue;
                    }
                    String oldJson = course ? "{}" : objectMapper.writeValueAsString(Map.of("name", s.getName(), "className", s.getClassName()!=null?s.getClassName():"", "courseYear", s.getCourseYear()!=null?s.getCourseYear():"", "email", s.getEmail()!=null?s.getEmail():""));
                    if (!course) {
                        s.setName(row.getName());
                        s.setClassName(row.getClassName());
                        s.setCourseYear(row.getCourseYear());
                        s.setEmail(row.getEmail());
                        studentRepository.save(s);
                    }
                    String createdIds = objectMapper.writeValueAsString(importIds(s, target, false, newClass));
                    details.add(ImportHistoryDetail.builder().historyId(historyId).rowNum(idx+1).data(dataJson).oldData(oldJson).status("UPDATED").createdIds(createdIds).build());
                    updated++;
                } else {
                    User user = User.builder().id(UUID.randomUUID()).username(mssv)
                        .passwordHash(passwordEncoder.encode(UniversityService.DEFAULT_STUDENT_PASSWORD))
                        .role("STUDENT").email(row.getEmail()).enabled(true).build();
                    userRepository.save(user);
                    Student s = Student.builder().id(UUID.randomUUID()).userId(user.getId()).mssv(mssv).name(row.getName()).className(course ? null : row.getClassName()).courseYear(row.getCourseYear()).email(row.getEmail()).build();
                    studentRepository.save(s);
                    String createdIds = objectMapper.writeValueAsString(importIds(s, target, true, newClass));
                    details.add(ImportHistoryDetail.builder().historyId(historyId).rowNum(idx+1).data(dataJson).status("CREATED").createdIds(createdIds).build());
                    created++;
                }
            } catch (Exception e) {
                throw new IllegalArgumentException("Lỗi dòng MSSV " + mssv + ": " + e.getMessage(), e);
            }
        }
        detailRepo.saveAll(details);
        history.setCreatedCount(created);
        history.setUpdatedCount(updated);
        history.setErrorCount(0);
        historyRepo.save(history);
        return Map.of("historyId", historyId.toString(), "created", created, "updated", updated, "skipped", skipped, "total", created + updated);
    }

    private CourseClass courseClass(String code, QuickImport quick) {
        if (quick.enabled()) {
            if (code.length() > 50) throw new IllegalArgumentException("Mã lớp học phần tối đa 50 ký tự");
            var target = classes.findByCodeAndTermId(code, quick.termId()).orElse(null);
            if (target != null && target.isArchived()) throw new IllegalArgumentException("Lớp học phần đã kết thúc");
            if (target != null && quick.selectedClass() && courses.findByCode(quick.courseCode().trim())
                    .filter(c -> c.getId().equals(target.getCourseId())).isEmpty())
                throw new IllegalArgumentException("Mã lớp đã thuộc học phần khác trong học kỳ này");
            return target;
        }
        var matches = classes.findByCodeAndArchivedFalse(code);
        if (matches.isEmpty()) throw new IllegalArgumentException("Không tìm thấy lớp học phần đang hoạt động: " + code);
        if (matches.size() > 1) throw new IllegalArgumentException("Mã lớp học phần trùng giữa các học kỳ: " + code);
        return matches.get(0);
    }

    private List<String> importIds(Student student, CourseClass target, boolean created, boolean newClass) throws com.fasterxml.jackson.core.JsonProcessingException {
        var ids = new ArrayList<String>();
        if (target != null) {
            UUID classId = target.getId();
            university.requireMutableClass(classId);
            var prior = enrollments.findById(new EnrollmentId(student.getId(), classId));
            if (prior.isEmpty() || !"ACTIVE".equals(prior.get().getStatus())) {
                String previous = prior.isEmpty() ? "" : objectMapper.writeValueAsString(prior.get());
                university.enroll(classId, new UniversityService.EnrollmentInput(List.of(student.getMssv()), "REGULAR"));
                ids.add("enrollment:" + student.getId() + ":" + classId + ":" + previous);
            }
        }
        if (newClass) ids.add("class:" + target.getId());
        if (created || target == null) ids.add("student:" + student.getId());
        if (created) ids.add("user:" + student.getUserId());
        return ids;
    }

    // overload for backward compat (no filename)
    @Transactional
    public Map<String, Object> confirm(StudentImportConfirmRequest req) {
        return confirm(req, "students.xlsx", false, new QuickImport(null, null, null, null));
    }

    private UUID getCurrentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof User u) return u.getId();
        if (auth != null && auth.getPrincipal() instanceof String s) try { return UUID.fromString(s); } catch(Exception e){ return null; }
        return null;
    }

    private boolean isEmptyRow(Row row) {
        for (int c = 0; c < 5; c++) {
            Cell cell = row.getCell(c);
            if (cell != null && !getCellString(cell).isBlank()) return false;
        }
        return true;
    }

    private String getCellString(Cell cell) {
        if (cell == null) return "";
        try {
            DataFormatter fmt = new DataFormatter();
            String v = fmt.formatCellValue(cell);
            return v != null ? v.trim() : "";
        } catch (Exception e) {
            return "";
        }
    }
}
