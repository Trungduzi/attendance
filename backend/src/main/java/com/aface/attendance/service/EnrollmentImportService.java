package com.aface.attendance.service;

import com.aface.attendance.entity.Student;
import com.aface.attendance.repository.EnrollmentRepository;
import com.aface.attendance.repository.StudentRepository;
import com.aface.attendance.repository.UserRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
public class EnrollmentImportService {
    private final UniversityService university;
    private final StudentRepository students;
    private final EnrollmentRepository enrollments;
    private final UserRepository users;
    private final PasswordEncoder encoder;

    public record PreviewInput(List<String> mssvs) {}
    public record Existing(String mssv, String name, String className, String courseYear, boolean active) {}
    public record Preview(List<Existing> existing, List<String> missing) {}
    public record NewStudent(String mssv, String name, String className, String courseYear,
                             @Email(message = "Email không hợp lệ") String email) {}
    public record ConfirmInput(List<String> mssvs, @Valid List<NewStudent> newStudents,
                               String studyType, String password) {}

    @Transactional
    public Preview preview(UUID classId, PreviewInput input) {
        checkSize(input.mssvs() == null ? 0 : input.mssvs().size());
        var codes = new LinkedHashSet<String>();
        for (String value : input.mssvs()) codes.add(UniversityService.studentCode(value));
        university.requireRosterChange(classId);
        var profiles = new HashMap<String, Student>();
        for (var student : students.findByMssvIn(codes)) profiles.put(student.getMssv(), student);
        var activeIds = new HashSet<UUID>();
        for (var enrollment : enrollments.findByCourseClassId(classId)) activeIds.add(enrollment.getStudentId());

        var existing = new ArrayList<Existing>();
        var missing = new ArrayList<String>();
        for (String code : codes) {
            var student = profiles.get(code);
            if (student == null) {
                missing.add(code);
            } else {
                existing.add(new Existing(code, student.getName(), student.getClassName(), student.getCourseYear(),
                    activeIds.contains(student.getId())));
            }
        }
        return new Preview(existing, missing);
    }

    public Map<String, Object> confirm(UUID classId, ConfirmInput input) {
        List<String> existing = input.mssvs() == null ? List.of() : input.mssvs();
        List<NewStudent> creating = input.newStudents() == null ? List.of() : input.newStudents();
        checkSize(existing.size() + creating.size());
        var codes = new LinkedHashSet<String>();
        for (String value : existing) codes.add(UniversityService.studentCode(value));
        var profiles = new ArrayList<Student>();
        for (var row : creating) {
            if (row == null) throw new IllegalArgumentException("Thiếu thông tin sinh viên mới");
            String code = UniversityService.studentCode(row.mssv());
            if (!codes.add(code)) throw new IllegalArgumentException("Trùng MSSV " + code + " trong danh sách");
            String email = row.email() == null || row.email().isBlank() ? code + "@actvn.edu.vn" : row.email();
            profiles.add(UniversityService.newProfile(code, row.name(), row.className(), row.courseYear(), email));
        }
        if (!profiles.isEmpty()) {
            university.requireActorPassword(input.password());
            if (users.existsByUsernameIn(profiles.stream().map(Student::getMssv).toList()))
                throw new IllegalArgumentException("Có tài khoản đã tồn tại. Vui lòng kiểm tra lại danh sách trước khi tạo hồ sơ");
        }

        // Hash each account separately before acquiring the term and class locks.
        // The transactional enrollment rechecks the roster and saves all three entity types together.
        var accounts = profiles.stream().map(student -> UniversityService.accountFor(student,
            encoder.encode(UniversityService.DEFAULT_STUDENT_PASSWORD))).toList();
        var request = new UniversityService.EnrollmentInput(List.copyOf(codes), input.studyType());
        var result = new HashMap<>(university.enroll(classId, request, accounts));
        result.put("newProfiles", accounts.size());
        return result;
    }

    private static void checkSize(int count) {
        if (count < 1 || count > 1000) throw new IllegalArgumentException("Nhập từ 1 đến 1.000 MSSV mỗi lần");
    }
}
