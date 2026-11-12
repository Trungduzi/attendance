package com.aface.attendance.service;

import com.aface.attendance.entity.AttendanceRecord;
import com.aface.attendance.entity.AttendanceSession;
import com.aface.attendance.entity.Schedule;
import com.aface.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TeacherStudentAttendanceService {
    private final TeacherAccessService access;
    private final CourseClassRepository classes;
    private final CourseRepository courses;
    private final ScheduleRepository schedules;
    private final AttendanceSessionRepository sessions;
    private final AttendanceRecordRepository records;
    private final EnrollmentRepository enrollments;
    private final StudentRepository students;
    private final FaceReferenceImageRepository images;

    private record Absence(AttendanceRecord record, AttendanceSession session, Schedule schedule) {}

    // Keep the same session per schedule that the class calendar and report use.
    private List<Absence> classAbsences(UUID classId, List<Schedule> lessons) {
        var scheduleById = lessons.stream().collect(Collectors.toMap(Schedule::getId, s -> s));
        var chosen = new HashMap<UUID, AttendanceSession>();
        var candidates = sessions.findByCourseClassId(classId).stream().filter(s -> scheduleById.containsKey(s.getScheduleId()))
                .sorted(Comparator.comparing((AttendanceSession s) -> "OPEN".equals(s.getStatus()) ? 0 : 1)
                        .thenComparing(AttendanceSession::getStartedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
        candidates.forEach(s -> chosen.putIfAbsent(s.getScheduleId(), s));
        var sessionById = chosen.values().stream().collect(Collectors.toMap(AttendanceSession::getId, s -> s));
        if (sessionById.isEmpty()) return List.of();
        return records.findBySessionIdInAndStatus(sessionById.keySet(), "ABSENT").stream()
                .filter(r -> { var s = sessionById.get(r.getSessionId()); return s != null && ("CLOSED".equals(s.getStatus()) || Boolean.TRUE.equals(r.getManualOverride())); })
                .map(r -> { var s = sessionById.get(r.getSessionId()); return new Absence(r, s, scheduleById.get(s.getScheduleId())); })
                .toList();
    }

    // Caller already checked access to the class.
    Map<UUID, Long> absenceCounts(UUID classId, List<Schedule> lessons) {
        return classAbsences(classId, lessons).stream().collect(Collectors.groupingBy(a -> a.record().getStudentId(), Collectors.counting()));
    }

    private void requireStudent(UUID classId, UUID studentId) {
        access.requireClass(classId);
        if (!enrollments.existsByStudentIdAndCourseClassId(studentId, classId))
            throw new IllegalArgumentException("Sinh viên không thuộc danh sách đăng ký hiện tại của lớp");
    }

    @Transactional(readOnly = true)
    public Map<String, Object> detail(UUID classId, UUID studentId) {
        requireStudent(classId, studentId);
        var student = students.findById(studentId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sinh viên"));
        var courseClass = classes.findById(classId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp học phần"));
        var course = courses.findById(courseClass.getCourseId()).orElse(null);
        var classLessons = schedules.findByCourseClassId(classId);
        var absences = classAbsences(classId, classLessons).stream()
                .filter(a -> studentId.equals(a.record().getStudentId()))
                .sorted(Comparator.comparing((Absence a) -> a.schedule().getDate(), Comparator.nullsLast(Comparator.reverseOrder()))
                        .thenComparing(a -> a.schedule().getStartTiet(), Comparator.nullsLast(Comparator.naturalOrder())))
                .map(a -> {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("sessionId", a.session().getId());
                    item.put("date", a.schedule().getDate());
                    item.put("startTiet", a.schedule().getStartTiet());
                    item.put("endTiet", a.schedule().getEndTiet());
                    item.put("sessionStatus", a.session().getStatus());
                    item.put("manualOverride", Boolean.TRUE.equals(a.record().getManualOverride()));
                    item.put("reason", Boolean.TRUE.equals(a.record().getManualOverride()) ? a.record().getManualReason() : null);
                    item.put("adjustedAt", a.record().getManualUpdatedAt());
                    return item;
                }).toList();
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", student.getId()); result.put("name", student.getName()); result.put("mssv", student.getMssv());
        result.put("className", student.getClassName()); result.put("courseClassCode", courseClass.getCode());
        result.put("courseName", course == null ? null : course.getName());
        result.put("hasReferenceImage", images.existsById(studentId));
        result.put("totalLessons", classLessons.size());
        result.put("absenceCount", absences.size()); result.put("absences", absences);
        return result;
    }

    @Transactional(readOnly = true)
    public Optional<byte[]> image(UUID classId, UUID studentId) {
        requireStudent(classId, studentId);
        return images.findById(studentId).map(image -> image.getImageData());
    }
}
