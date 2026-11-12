package com.aface.attendance.service;

import com.aface.attendance.entity.CourseClass;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.CourseClassRepository;
import com.aface.attendance.repository.TeacherRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TeacherAccessService {
    private final TeacherRepository teacherRepo;
    private final CourseClassRepository classRepo;

    public User currentUser() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof User user)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập lại");
        }
        if (!Set.of("TEACHER", "ADMIN").contains(user.getRole())) throw forbidden();
        return user;
    }

    public Set<UUID> classIds() {
        var user = currentUser();
        if ("ADMIN".equals(user.getRole())) {
            return classRepo.findAll().stream().map(CourseClass::getId).collect(Collectors.toSet());
        }
        var teacher = teacherRepo.findByUserId(user.getId()).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Tài khoản chưa được liên kết với hồ sơ giảng viên. Vui lòng liên hệ phòng Đào tạo."));
        return classRepo.findAll().stream().filter(c -> teacher.getId().equals(c.getTeacherId()))
                .map(CourseClass::getId).collect(Collectors.toSet());
    }

    public void requireClass(UUID classId) {
        if (!classIds().contains(classId)) throw forbidden();
    }

    private ResponseStatusException forbidden() {
        return new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không được phân công giảng dạy lớp học phần này");
    }
}
