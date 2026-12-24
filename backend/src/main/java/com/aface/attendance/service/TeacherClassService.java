package com.aface.attendance.service;

import com.aface.attendance.entity.CourseClass;
import com.aface.attendance.entity.Schedule;
import com.aface.attendance.entity.Student;
import com.aface.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TeacherClassService {
    private final TeacherAccessService access;
    private final CourseClassRepository classes;
    private final CourseRepository courses;
    private final ScheduleRepository schedules;
    private final EnrollmentRepository enrollments;
    private final StudentRepository students;
    private final ScheduleService scheduleService;
    private final TeacherStudentAttendanceService studentAttendance;
    private final AcademicTermRepository terms;

    @Transactional(readOnly = true)
    public List<Map<String, Object>> list() {
        var ids = access.classIds();
        if (ids.isEmpty()) return List.of();
        var byClass = schedules.findAll().stream().filter(s -> ids.contains(s.getCourseClassId()))
                .collect(Collectors.groupingBy(Schedule::getCourseClassId));
        return classes.findAllById(ids).stream().sorted(Comparator.comparing(CourseClass::getCode))
                .map(c -> summary(c, byClass.getOrDefault(c.getId(), List.of()))).toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> detail(UUID classId) {
        access.requireClass(classId);
        var courseClass = classes.findById(classId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp học phần"));
        var classSchedules = schedules.findByCourseClassId(classId);
        var absenceCounts = studentAttendance.absenceCounts(classId, classSchedules);
        var studentIds = enrollments.findByCourseClassId(classId).stream().map(e -> e.getStudentId()).toList();
        var roster = students.findAllById(studentIds).stream().sorted(Comparator.comparing(Student::getMssv))
                .map(s -> Map.<String, Object>of("id", s.getId(), "mssv", s.getMssv(), "name", s.getName(),
                        "className", Objects.toString(s.getClassName(), ""), "absenceCount", absenceCounts.getOrDefault(s.getId(), 0L))).toList();
        var lessons = scheduleService.getTeacherSchedules(null).stream()
                .filter(s -> classId.toString().equals(s.get("courseClassId")))
                .sorted(Comparator.comparing((Map<String, Object> s) -> Objects.toString(s.get("date"), ""))
                        .thenComparing(s -> (Integer) s.get("startTiet"), Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();
        return Map.of("courseClass", summary(courseClass, classSchedules), "students", roster, "schedules", lessons);
    }

    private Map<String, Object> summary(CourseClass courseClass, List<Schedule> lessons) {
        var course = courses.findById(courseClass.getCourseId()).orElse(null);
        var dates = lessons.stream().map(Schedule::getDate).filter(Objects::nonNull).sorted().toList();
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        LocalDate first = dates.isEmpty() ? null : dates.getFirst();
        LocalDate last = dates.isEmpty() ? null : dates.getLast();
        String state = first == null ? "NO_SCHEDULE" : first.isAfter(today) ? "UPCOMING" : last.isBefore(today) ? "COMPLETED" : "ACTIVE";
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", courseClass.getId());
        out.put("classCode", courseClass.getCode());
        var term = courseClass.getTermId() == null ? null : terms.findById(courseClass.getTermId()).orElse(null);
        if (courseClass.isArchived() || (term != null && term.isClosed())) state = "COMPLETED";
        out.put("termLabel", term == null ? "Chưa phân kỳ" : term.getAcademicYear() + " · " + term.getName());
        out.put("courseCode", course == null ? null : course.getCode());
        out.put("courseName", course == null ? null : course.getName());
        out.put("studentCount", enrollments.findByCourseClassId(courseClass.getId()).size());
        out.put("scheduleCount", lessons.size());
        out.put("firstDate", first);
        out.put("lastDate", last);
        out.put("state", state);
        return out;
    }
}
