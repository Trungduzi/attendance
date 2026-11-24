package com.aface.attendance.service;

import com.aface.attendance.dto.request.EnrollmentSyncRequest;
import com.aface.attendance.entity.Enrollment;
import com.aface.attendance.repository.CourseClassRepository;
import com.aface.attendance.repository.EnrollmentRepository;
import com.aface.attendance.repository.StudentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
public class EnrollmentService {

    private final EnrollmentRepository enrollmentRepo;
    private final StudentRepository studentRepo;
    private final CourseClassRepository classRepo;
    private final UniversityService university;

    @Transactional
    public Map<String, Object> sync(EnrollmentSyncRequest req) {
        university.requireTerm(req.getTermId());
        if (req.getRows() == null || req.getRows().isEmpty() || req.getRows().size() > 10000) throw new IllegalArgumentException("File đăng ký cần từ 1 đến 10.000 dòng");
        int created = 0, skipped = 0;
        List<Map<String, Object>> details = new ArrayList<>();
        for (var row : req.getRows()) {
            String mssv = row.getMssv() != null ? row.getMssv().trim() : "";
            String lopHP = row.getLopHP() != null ? row.getLopHP().trim() : "";
            if (mssv.isBlank() || lopHP.isBlank()) {
                details.add(Map.of("mssv", mssv, "lopHP", lopHP, "status", "fail", "error", "Thiếu MSSV hoặc Lớp HP"));
                skipped++;
                continue;
            }
            var studentOpt = studentRepo.findByMssv(mssv);
            if (studentOpt.isEmpty()) {
                details.add(Map.of("mssv", mssv, "lopHP", lopHP, "status", "fail", "error", "Không tìm thấy SV " + mssv));
                skipped++;
                continue;
            }
            var classOpt = classRepo.findByCodeAndTermId(lopHP, req.getTermId());
            if (classOpt.isEmpty()) {
                details.add(Map.of("mssv", mssv, "lopHP", lopHP, "status", "fail", "error", "Không tìm thấy lớp " + lopHP));
                skipped++;
                continue;
            }
            var student = studentOpt.get();
            var cc = classOpt.get();
            if (enrollmentRepo.existsByStudentIdAndCourseClassId(student.getId(), cc.getId())) {
                details.add(Map.of("mssv", mssv, "lopHP", lopHP, "status", "exists"));
                skipped++;
                continue;
            }
            university.enroll(cc.getId(), new UniversityService.EnrollmentInput(List.of(mssv), req.getStudyType()));
            details.add(Map.of("mssv", mssv, "lopHP", lopHP, "status", "ok"));
            created++;
        }
        return Map.of("created", created, "skipped", skipped, "total", req.getRows().size(), "details", details);
    }
}
