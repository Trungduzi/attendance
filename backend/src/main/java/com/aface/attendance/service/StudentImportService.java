package com.aface.attendance.service;

import com.aface.attendance.dto.request.StudentImportConfirmRequest;
import com.aface.attendance.dto.response.StudentImportPreviewResponse;
import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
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

    private final StudentRepository studentRepository;
    private final UserRepository userRepository;
    private final ImportHistoryRepository historyRepo;
    private final ImportHistoryDetailRepository detailRepo;
    private final PasswordEncoder passwordEncoder;
    private final ObjectMapper objectMapper;

    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+$");

    public StudentImportPreviewResponse preview(MultipartFile file) {
        try (InputStream is = file.getInputStream(); Workbook wb = new XSSFWorkbook(is)) {
            Sheet sheet = wb.getSheetAt(0);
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
                String className = getCellString(row.getCell(2));
                String courseYear = getCellString(row.getCell(3));
                String email = getCellString(row.getCell(4));

                List<String> errors = new ArrayList<>();
                if (mssv.isBlank()) errors.add("Thiếu MSSV");
                else {
                    if (!seenMssv.add(mssv)) errors.add("Trùng MSSV trong file");
                    else if (studentRepository.existsByMssv(mssv)) {
                        // cho phép cập nhật, không tính lỗi nhưng cảnh báo
                    }
                }
                if (name.isBlank()) errors.add("Thiếu Họ tên");
                if (!email.isBlank() && !EMAIL_PATTERN.matcher(email).matches()) errors.add("Email sai định dạng");
                if (!mssv.isBlank() && !mssv.matches("^[A-Za-z0-9_-]{1,20}$")) errors.add("MSSV sai định dạng");

                previews.add(StudentImportPreviewResponse.RowPreview.builder()
                        .rowNum(i + 1)
                        .mssv(mssv)
                        .name(name)
                        .className(className)
                        .courseYear(courseYear)
                        .email(email)
                        .errors(errors)
                        .valid(errors.isEmpty())
                        .build());
            }
            int valid = (int) previews.stream().filter(StudentImportPreviewResponse.RowPreview::isValid).count();
            return StudentImportPreviewResponse.builder()
                    .totalRows(total)
                    .validRows(valid)
                    .errorRows(total - valid)
                    .preview(previews)
                    .build();
        } catch (Exception e) {
            throw new IllegalArgumentException("Không đọc được file Excel: " + e.getMessage(), e);
        }
    }

    @Transactional
    public Map<String, Object> confirm(StudentImportConfirmRequest req, String filename) {
        UUID historyId = UUID.randomUUID();
        UUID actor = getCurrentUserId();
        ImportHistory history = ImportHistory.builder()
                .id(historyId).type("STUDENT").filename(filename)
                .totalRows(req.getRows().size()).createdCount(0).updatedCount(0).errorCount(0).status("COMPLETED").createdBy(actor).createdAt(java.time.Instant.now()).build();
        historyRepo.save(history);

        int created = 0, updated = 0;
        List<ImportHistoryDetail> details = new ArrayList<>();
        for (int idx = 0; idx < req.getRows().size(); idx++) {
            var row = req.getRows().get(idx);
            String mssv = row.getMssv() != null ? row.getMssv().trim() : "";
            if (mssv.isBlank()) continue;
            try {
                String dataJson = objectMapper.writeValueAsString(row);
                Optional<Student> existing = studentRepository.findByMssv(mssv);
                if (existing.isPresent()) {
                    Student s = existing.get();
                    String oldJson = objectMapper.writeValueAsString(Map.of("name", s.getName(), "className", s.getClassName()!=null?s.getClassName():"", "courseYear", s.getCourseYear()!=null?s.getCourseYear():"", "email", s.getEmail()!=null?s.getEmail():""));
                    s.setName(row.getName());
                    s.setClassName(row.getClassName());
                    s.setCourseYear(row.getCourseYear());
                    s.setEmail(row.getEmail());
                    studentRepository.save(s);
                    String createdIds = objectMapper.writeValueAsString(List.of("student:" + s.getId()));
                    details.add(ImportHistoryDetail.builder().historyId(historyId).rowNum(idx+1).data(dataJson).oldData(oldJson).status("UPDATED").createdIds(createdIds).build());
                    updated++;
                } else {
                    User user = User.builder().id(UUID.randomUUID()).username(mssv).passwordHash(passwordEncoder.encode("123456")).role("STUDENT").email(row.getEmail()).enabled(true).build();
                    userRepository.save(user);
                    Student s = Student.builder().id(UUID.randomUUID()).userId(user.getId()).mssv(mssv).name(row.getName()).className(row.getClassName()).courseYear(row.getCourseYear()).email(row.getEmail()).build();
                    studentRepository.save(s);
                    String createdIds = objectMapper.writeValueAsString(List.of("user:" + user.getId(), "student:" + s.getId()));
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
        return Map.of("historyId", historyId.toString(), "created", created, "updated", updated, "total", created + updated);
    }

    // overload for backward compat (no filename)
    @Transactional
    public Map<String, Object> confirm(StudentImportConfirmRequest req) {
        return confirm(req, "students.xlsx");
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
