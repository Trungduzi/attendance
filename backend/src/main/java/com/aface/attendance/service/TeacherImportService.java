package com.aface.attendance.service;

import com.aface.attendance.dto.request.TeacherImportConfirmRequest;
import com.aface.attendance.dto.response.TeacherImportPreviewResponse;
import com.aface.attendance.entity.Teacher;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.TeacherRepository;
import com.aface.attendance.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.InputStream;
import java.util.*;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class TeacherImportService {
    private static final Pattern EMAIL = Pattern.compile("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+$");
    private final TeacherRepository teachers;
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;

    public TeacherImportPreviewResponse preview(MultipartFile file) {
        try (InputStream input = file.getInputStream(); Workbook workbook = new XSSFWorkbook(input)) {
            Sheet sheet = workbook.getSheetAt(0);
            List<TeacherImportPreviewResponse.RowPreview> rows = new ArrayList<>();
            Set<String> seen = new HashSet<>();
            for (int i = 1; i <= sheet.getLastRowNum(); i++) {
                Row row = sheet.getRow(i);
                if (row == null || empty(row)) continue;
                String code = value(row.getCell(0));
                String name = value(row.getCell(1));
                String email = value(row.getCell(2));
                List<String> errors = new ArrayList<>();
                if (code.isBlank()) errors.add("Thiếu Mã GV");
                else if (!code.matches("^[A-Za-z0-9_-]{1,30}$")) errors.add("Mã GV chỉ gồm chữ, số, - hoặc _");
                else if (!seen.add(code)) errors.add("Trùng Mã GV trong file");
                if (teachers.hasHiddenIdentity(code, email)) errors.add("Không thể sử dụng mã hoặc email này");
                if (name.isBlank()) errors.add("Thiếu Họ tên");
                if (!email.isBlank() && !EMAIL.matcher(email).matches()) errors.add("Email sai định dạng");
                rows.add(TeacherImportPreviewResponse.RowPreview.builder().rowNum(i + 1).code(code).name(name).email(email).errors(errors).valid(errors.isEmpty()).build());
            }
            int valid = (int) rows.stream().filter(TeacherImportPreviewResponse.RowPreview::isValid).count();
            return TeacherImportPreviewResponse.builder().totalRows(rows.size()).validRows(valid).errorRows(rows.size() - valid).preview(rows).build();
        } catch (Exception error) {
            throw new IllegalArgumentException("Không đọc được file Excel: " + error.getMessage());
        }
    }

    @Transactional
    public Map<String, Object> confirm(TeacherImportConfirmRequest request) {
        int created = 0, updated = 0;
        for (TeacherImportConfirmRequest.Row row : request.getRows()) {
            String code = row.getCode() == null ? "" : row.getCode().trim();
            if (code.isBlank()) continue;
            if (teachers.hasHiddenIdentity(code, row.getEmail()))
                throw new IllegalArgumentException("Không thể sử dụng mã hoặc email này: " + code);
            Teacher teacher = teachers.findByCode(code).orElse(null);
            if (teacher == null) {
                User user = users.findByUsername(code).orElseGet(() -> users.save(User.builder().id(UUID.randomUUID()).username(code).passwordHash(passwordEncoder.encode("123456")).role("TEACHER").email(row.getEmail()).enabled(true).build()));
                teacher = Teacher.builder().id(UUID.randomUUID()).userId(user.getId()).code(code).name(row.getName().trim()).email(blankToNull(row.getEmail())).build();
                teachers.save(teacher);
                created++;
            } else {
                teacher.setName(row.getName().trim());
                teacher.setEmail(blankToNull(row.getEmail()));
                if (teacher.getUserId() == null) {
                    User user = users.findByUsername(code).orElseGet(() -> users.save(User.builder().id(UUID.randomUUID()).username(code).passwordHash(passwordEncoder.encode("123456")).role("TEACHER").email(row.getEmail()).enabled(true).build()));
                    teacher.setUserId(user.getId());
                }
                teachers.save(teacher);
                updated++;
            }
        }
        return Map.of("created", created, "updated", updated, "total", created + updated, "defaultPassword", "123456");
    }

    private boolean empty(Row row) { for (int i = 0; i < 3; i++) if (!value(row.getCell(i)).isBlank()) return false; return true; }
    private String value(Cell cell) { return cell == null ? "" : new DataFormatter().formatCellValue(cell).trim(); }
    private String blankToNull(String value) { return value == null || value.isBlank() ? null : value.trim(); }
}
