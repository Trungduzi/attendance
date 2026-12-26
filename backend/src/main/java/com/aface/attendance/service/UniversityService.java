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
    static final String DEFAULT_STUDENT_PASSWORD = "123456";

    private final AcademicTermRepository terms;
    private final CourseClassRepository classes;
    private final CourseRepository courses;
    private final TeacherRepository teachers;
    private final UserRepository users;
    private final StudentRepository students;
    private final EnrollmentRepository enrollments;
    private final AttendanceSessionRepository sessions;
    private final ScheduleRepository schedules;
    private final TeacherAccessService access;
    private final NamedParameterJdbcTemplate jdbc;

    public record TermInput(String academicYear, String name, LocalDate startDate, LocalDate endDate) {}
    public record ClassInput(UUID termId, String code, String courseCode, String courseName,
                             UUID teacherId, Integer capacity, Integer warningPercent) {}
    public record EnrollmentInput(List<String> mssvs, String studyType) {}

    public record StudentInput(String mssv, String name, String className, String courseYear,
                               @jakarta.validation.constraints.Email String email, String password,
                               UUID courseClassId, String studyType) {}

    public record TeacherInput(String code, String name,
                               @jakarta.validation.constraints.Email(message = "Email sai định dạng") String email,
                               String phone, String password) {}

    public record GroupInput(String className, String courseYear, boolean confirmTransfer) {}

    private static String optional(String value, int max, String label) {
        return value == null || value.isBlank() ? null : required(value, max, label);
    }

    static String studentCode(String value) {
        String code = required(value, 20, "MSSV");
        if (!code.matches("[A-Za-z0-9_-]+")) throw new IllegalArgumentException("MSSV sai định dạng");
        return code;
    }

    static Student newProfile(String code, String name, String className, String courseYear, String email) {
        return Student.builder().id(UUID.randomUUID()).userId(UUID.randomUUID()).mssv(code)
            .name(required(name, 255, "Họ tên"))
            .className(optional(className, 100, "Lớp hành chính"))
            .courseYear(optional(courseYear, 20, "Khóa"))
            .email(optional(email, 255, "Email")).build();
    }

    record StudentAccount(Student student, User user) {}

    static StudentAccount accountFor(Student student, String passwordHash) {
        var user = User.builder().id(student.getUserId()).username(student.getMssv()).role("STUDENT")
            .email(student.getEmail()).passwordHash(passwordHash).enabled(true).build();
        return new StudentAccount(student, user);
    }

    private String encodeInitialPassword(String password) {
        if (password == null || password.isBlank() || password.length() < 8 ||
            password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("Mật khẩu cần ít nhất 8 ký tự, tối đa 72 byte");
        }
        return encoder.encode(password);
    }

    public void createTeacher(TeacherInput input) {
        String code = required(input.code(), 30, "Mã giảng viên");
        if (!code.matches("[A-Za-z0-9_-]+"))
            throw new IllegalArgumentException("Mã giảng viên chỉ gồm chữ, số, - hoặc _");
        String name = required(input.name(), 255, "Họ tên");
        String email = optional(input.email(), 255, "Email");
        String phone = Teacher.normalizePhone(input.phone());
        if (teachers.hasHiddenIdentity(code, email))
            throw new IllegalArgumentException("Không thể sử dụng mã hoặc email này");
        if (teachers.existsByCode(code) || users.existsByUsername(code))
            throw new IllegalArgumentException("Mã giảng viên hoặc tài khoản đã tồn tại trong hệ thống.");
        if (email != null && teachers.existsByEmailIgnoreCase(email))
            throw new IllegalArgumentException("Email đã được sử dụng cho giảng viên khác.");
        var user = User.builder().id(UUID.randomUUID()).username(code).role("TEACHER")
            .email(email).passwordHash(encodeInitialPassword(input.password())).enabled(true).build();
        users.save(user);
        teachers.save(Teacher.builder().id(UUID.randomUUID()).userId(user.getId())
            .code(code).name(name).email(email).phone(phone).build());
    }

    public void createStudent(StudentInput input) {
        String code = studentCode(input.mssv());
        if (students.existsByMssv(code) || users.existsByUsername(code))
            throw new IllegalArgumentException("MSSV hoặc tài khoản đã tồn tại trong hệ thống.");
        var student = newProfile(code, input.name(), input.className(), input.courseYear(), input.email());
        String passwordHash = input.password() == null && input.courseClassId() == null
            ? encoder.encode(DEFAULT_STUDENT_PASSWORD) : encodeInitialPassword(input.password());
        users.save(accountFor(student, passwordHash).user());
        students.save(student);
        if (input.courseClassId() != null)
            enroll(input.courseClassId(), new EnrollmentInput(List.of(code), input.studyType()));
    }

    public void assignGroup(UUID studentId, GroupInput input) {
        var student = students.findById(studentId)
            .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sinh viên"));
        String group = required(input.className(), 100, "Lớp hành chính");
        String year = optional(input.courseYear(), 20, "Khóa");
        boolean sameGroup = group.equals(student.getClassName());
        boolean sameYear = Objects.equals(year, optional(student.getCourseYear(), 20, "Khóa"));
        if (sameGroup && sameYear) throw new IllegalArgumentException("Sinh viên đã thuộc lớp này");
        if (!input.confirmTransfer() && ((!sameGroup && student.getClassName() != null && !student.getClassName().isBlank())
            || (!sameYear && student.getCourseYear() != null && !student.getCourseYear().isBlank())))
            throw new IllegalArgumentException("Cần xác nhận chuyển lớp hoặc thay đổi khóa");
        student.setClassName(group);
        student.setCourseYear(year);
        students.save(student);
    }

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

    private CourseClass lockClassInOpenTerm(UUID id) {
        var existing = classes.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp học phần"));
        requireTerm(existing.getTermId());
        return classes.findByIdForUpdate(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp học phần"));
    }

    public CourseClass requireMutableClass(UUID id) {
        var cc = lockClassInOpenTerm(id);
        if (cc.isArchived()) throw new IllegalArgumentException("Lớp học phần đã kết thúc");
        return cc;
    }

    public CourseClass setCompleted(UUID id, boolean completed) {
        var cc = lockClassInOpenTerm(id);
        if (cc.isArchived() == completed) return cc;
        if (completed) requireNoOpenSession(id);
        cc.setArchived(completed);
        audit(id, completed ? "CLASS_COMPLETED" : "CLASS_REOPENED",
            (completed ? "Kết thúc lớp " : "Mở lại lớp ") + cc.getCode());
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
        validateLessonDate(requireTerm(termId), date);
    }

    private static void validateLessonDate(AcademicTerm term, LocalDate date) {
        if (date == null) throw new IllegalArgumentException("Vui lòng chọn ngày học");
        if (term != null && (date.isBefore(term.getStartDate()) || date.isAfter(term.getEndDate())))
            throw new IllegalArgumentException("Ngày học phải nằm trong thời gian của học kỳ đã chọn");
    }

    public CourseClass saveClass(UUID id, ClassInput input) {
        var cc = id == null ? new CourseClass() : requireMutableClass(id);
        if (input.termId() == null) throw new IllegalArgumentException("Vui lòng chọn năm học và học kỳ cho lớp");
        var term = requireTerm(input.termId());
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
        if (id == null) cc.setTeacherId(input.teacherId());
        else changeTeacher(cc, input.teacherId());
        cc.setTermId(input.termId()); cc.setCode(code); cc.setCourseId(course.getId());
        cc.setCapacity(input.capacity()); cc.setWarningPercent(warning);
        cc = classes.saveAndFlush(cc);
        audit(cc.getId(), id == null ? "CLASS_CREATED" : "CLASS_UPDATED", code + " · " + term.getAcademicYear() + " · " + term.getName());
        return cc;
    }

    public CourseClass requireRosterChange(UUID classId) {
        var cc = requireMutableClass(classId);
        requireNoOpenSession(classId);
        return cc;
    }

    public Map<String, Object> enroll(UUID classId, EnrollmentInput input) {
        return enroll(classId, input, List.of());
    }

    public Map<String, Object> enroll(UUID classId, EnrollmentInput input, List<StudentAccount> newAccounts) {
        var cc = requireRosterChange(classId);
        String type = input.studyType() == null ? "REGULAR" : input.studyType();
        if (!Set.of("REGULAR", "RETAKE", "IMPROVEMENT").contains(type)) throw new IllegalArgumentException("Loại đăng ký không hợp lệ");
        if (input.mssvs() == null || input.mssvs().isEmpty() || input.mssvs().size() > 1000) throw new IllegalArgumentException("Nhập từ 1 đến 1.000 MSSV mỗi lần");
        var codes = new LinkedHashSet<String>();
        for (var code : input.mssvs()) codes.add(required(code, 20, "MSSV"));
        var profiles = new HashMap<String, Student>();
        for (var student : students.findByMssvIn(codes)) profiles.put(student.getMssv(), student);
        for (var account : newAccounts) {
            var student = account.student();
            if (!codes.contains(student.getMssv()) || profiles.putIfAbsent(student.getMssv(), student) != null)
                throw new IllegalArgumentException("MSSV " + student.getMssv() + " đã tồn tại. Vui lòng kiểm tra lại danh sách");
        }
        var active = enrollments.findByCourseClassId(classId);
        var previous = new HashMap<UUID, Enrollment>();
        for (var e : active) previous.put(e.getStudentId(), e);
        for (var e : enrollments.findByCourseClassIdAndStatus(classId, "WITHDRAWN")) previous.put(e.getStudentId(), e);
        var newEnrollments = new ArrayList<Enrollment>();
        int skipped = 0;
        for (var code : codes) {
            var student = profiles.get(code);
            if (student == null) throw new IllegalArgumentException("Không tìm thấy sinh viên " + code + ". Nhập hồ sơ sinh viên trước");
            var enrollment = previous.get(student.getId());
            if (enrollment != null && "ACTIVE".equals(enrollment.getStatus())) { skipped++; continue; }
            if (enrollment == null) enrollment = Enrollment.builder().studentId(student.getId()).courseClassId(classId).build();
            enrollment.setStatus("ACTIVE"); enrollment.setStudyType(type); enrollment.setWithdrawnAt(null); enrollment.setWithdrawalReason(null);
            newEnrollments.add(enrollment);
        }
        if (cc.getCapacity() != null && active.size() + newEnrollments.size() > cc.getCapacity())
            throw new IllegalArgumentException("Đăng ký vượt sức chứa của lớp. Điều chỉnh sức chứa trước khi thêm sinh viên");
        if (!newEnrollments.isEmpty())
            checkStudentSchedules(classId, newEnrollments, schedules.findByCourseClassId(classId));
        if (!newAccounts.isEmpty()) {
            users.saveAll(newAccounts.stream().map(StudentAccount::user).toList());
            students.saveAll(newAccounts.stream().map(StudentAccount::student).toList());
            audit(classId, "STUDENT_CREATED", String.join(", ", newAccounts.stream().map(a -> a.student().getMssv()).toList()));
        }
        enrollments.saveAll(newEnrollments);
        if (!newEnrollments.isEmpty()) audit(classId, "ENROLLMENT_ADDED", type + " · " + String.join(", ", codes));
        return Map.of("created", newEnrollments.size(), "skipped", skipped);
    }

    private final org.springframework.security.crypto.password.PasswordEncoder encoder;
    private final RoomRepository rooms;
    private final LessonTimeSlotService slots;

    public record LessonInput(LocalDate date, String room, int startTiet, int endTiet) {}
    public record LessonBatchInput(List<LocalDate> dates, String room, int startTiet, int endTiet) {}
    public record LessonPatchInput(List<UUID> scheduleIds, LocalDate date, Integer shiftDays, String room,
                                   Integer startTiet, Integer endTiet) {}
    public record LessonDeleteInput(List<UUID> scheduleIds) {}

    // Called with the class locked in an open term by settings, directory and import.
    public void changeTeacher(CourseClass cc, UUID teacherId) {
        var previous = cc.getTeacherId();
        if (Objects.equals(previous, teacherId)) return;
        var next = lockTeacher(teacherId);
        var previousName = previous == null ? null : teachers.findHistoricalName(previous).orElse(null);
        var now = LocalDateTime.now(AttendancePolicyService.ZONE);
        var started = new HashSet<UUID>();
        for (var session : sessions.findByCourseClassId(cc.getId())) started.add(session.getScheduleId());
        for (var lesson : schedules.findByCourseClassId(cc.getId())) {
            if (lesson.isTeacherFrozen()) continue;
            boolean hasStarted = lesson.getDate().isBefore(now.toLocalDate())
                || (lesson.getDate().equals(now.toLocalDate()) && lesson.getStartTime() != null
                    && !lesson.getStartTime().isAfter(now.toLocalTime()));
            if (hasStarted || started.contains(lesson.getId())) {
                lesson.setTeacherFrozen(true);
                lesson.setLessonTeacherId(previous);
                lesson.setLessonTeacherName(previousName);
            } else if (teacherId != null) {
                checkConflicts(lesson, teacherId, true);
            }
        }
        cc.setTeacherId(teacherId);
        audit(cc.getId(), "TEACHER_CHANGED", "Giảng viên phụ trách: "
            + Objects.toString(previousName, "Chưa phân công") + " → "
            + (next == null ? "Chưa phân công" : next.getName()));
    }

    private Teacher lockTeacher(UUID teacherId) {
        return teacherId == null ? null : teachers.findByIdForUpdate(teacherId)
            .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giảng viên"));
    }

    public void checkNewLesson(Schedule lesson, UUID teacherId) {
        lockTeacher(teacherId);
        if (lesson.getRoomId() != null) rooms.lockForScheduling(List.of(lesson.getRoomId()));
        checkConflicts(lesson, teacherId, false);
        var classId = lesson.getCourseClassId();
        checkStudentSchedules(classId, enrollments.findByCourseClassId(classId), List.of(lesson));
    }

    private void checkStudentSchedules(UUID classId, List<Enrollment> roster, List<Schedule> lessons) {
        if (roster.isEmpty() || lessons.isEmpty()) return;
        var byDate = new HashMap<LocalDate, List<Schedule>>();
        for (var lesson : lessons) {
            if (lesson.getDate() != null)
                byDate.computeIfAbsent(lesson.getDate(), date -> new ArrayList<>()).add(lesson);
        }
        if (byDate.isEmpty()) return;
        var ids = roster.stream().map(Enrollment::getStudentId).toList();
        students.lockForScheduling(ids);
        for (var booked : schedules.findStudentLessons(ids, classId, byDate.keySet())) {
            var other = booked.getLesson();
            for (var lesson : byDate.get(other.getDate())) {
                String range = conflictingRange(lesson, other);
                if (range != null)
                    throw new IllegalArgumentException("Sinh viên " + booked.getMssv() + " trùng lịch với lớp "
                        + booked.getClassCode() + " ngày " + other.getDate() + ", " + range);
            }
        }
    }

    private static String conflictingRange(Schedule lesson, Schedule other) {
        boolean periodsOverlap = lesson.getStartTiet() != null && lesson.getEndTiet() != null
            && other.getStartTiet() != null && other.getEndTiet() != null
            && lesson.getStartTiet() <= other.getEndTiet() && other.getStartTiet() <= lesson.getEndTiet();
        boolean timesOverlap = lesson.getStartTime() != null && lesson.getEndTime() != null
            && other.getStartTime() != null && other.getEndTime() != null
            && lesson.getStartTime().isBefore(other.getEndTime()) && other.getStartTime().isBefore(lesson.getEndTime());
        if (!periodsOverlap && !timesOverlap) return null;
        return periodsOverlap ? "tiết " + other.getStartTiet() + "-" + other.getEndTiet()
            : other.getStartTime() + "-" + other.getEndTime();
    }

    private void checkConflicts(Schedule lesson, UUID teacherId, boolean changingTeacher) {
        checkConflicts(lesson, teacherId, changingTeacher, schedules.findByDate(lesson.getDate()));
    }

    private void checkConflicts(Schedule lesson, UUID teacherId, boolean changingTeacher, List<Schedule> booked) {
        for (var other : booked) {
            boolean sameClass = lesson.getCourseClassId().equals(other.getCourseClassId());
            if (changingTeacher && sameClass) continue;
            String range = conflictingRange(lesson, other);
            if (range == null) continue;
            var existing = classes.findById(other.getCourseClassId()).orElse(null);
            String reason;
            if (sameClass) reason = "lớp";
            else if (teacherId != null && (other.isTeacherFrozen() ? teacherId.equals(other.getLessonTeacherId())
                    : existing != null && teacherId.equals(existing.getTeacherId()))) reason = "giảng viên";
            else if (!changingTeacher && lesson.getRoomId() != null && lesson.getRoomId().equals(other.getRoomId())) reason = "phòng";
            else continue;
            throw new IllegalArgumentException("Trùng lịch " + reason + " với lớp "
                + (existing == null ? other.getCourseClassId() : existing.getCode()) + " ngày " + other.getDate() + ", " + range);
        }
    }

    public void addLesson(UUID id, LessonInput input) {
        addLessons(id, new LessonBatchInput(Collections.singletonList(input.date()),
            input.room(), input.startTiet(), input.endTiet()));
    }

    private Room lessonRoom(String name) {
        var roomName = required(name, 255, "Phòng học");
        return rooms.findByName(roomName).orElseGet(() ->
            rooms.save(Room.builder().id(UUID.randomUUID()).name(roomName).radiusM(100).build()));
    }

    private LessonTimeSlot lessonSlot(Integer start, Integer end) {
        if (start == null || end == null || start < 1 || end < start || end > 20)
            throw new IllegalArgumentException("Tiết bắt đầu và kết thúc phải từ 1 đến 20, theo đúng thứ tự");
        return slots.find(start, end).orElse(null);
    }

    private static void setPeriods(Schedule lesson, int start, int end, LessonTimeSlot slot) {
        lesson.setStartTiet(start);
        lesson.setEndTiet(end);
        lesson.setStartTime(slot == null ? null : slot.getStartTime());
        lesson.setEndTime(slot == null ? null : slot.getEndTime());
    }

    public void addLessons(UUID id, LessonBatchInput input) {
        var dates = input.dates();
        if (dates == null || dates.isEmpty() || dates.size() > 366)
            throw new IllegalArgumentException("Chọn từ 1 đến 366 ngày học");
        if (new HashSet<>(dates).size() != dates.size())
            throw new IllegalArgumentException("Danh sách có ngày học bị lặp");
        var cc = requireMutableClass(id);
        var term = requireTerm(cc.getTermId());
        for (var date : dates) validateLessonDate(term, date);
        var slot = lessonSlot(input.startTiet(), input.endTiet());
        var room = lessonRoom(input.room());
        var lessons = new ArrayList<Schedule>();
        for (var date : dates) {
            var lesson = Schedule.builder().courseClassId(id).roomId(room.getId()).date(date).build();
            setPeriods(lesson, input.startTiet(), input.endTiet(), slot);
            lessons.add(lesson);
        }
        checkLessonBatch(cc, lessons);
        if (lessons.size() == 1) schedules.save(lessons.getFirst());
        else schedules.saveAll(lessons);
        audit(id, "LESSON_ADDED", "Thêm " + describeLessons(lessons) + " · Phòng " + room.getName());
    }

    private List<Schedule> lockLessons(UUID classId, List<UUID> ids) {
        if (ids == null || ids.isEmpty() || ids.stream().anyMatch(Objects::isNull))
            throw new IllegalArgumentException("Vui lòng chọn buổi học");
        if (new HashSet<>(ids).size() != ids.size())
            throw new IllegalArgumentException("Danh sách có buổi học bị lặp");
        // Use the same lock order as attendance opening: lessons first, then term and class.
        var lessons = schedules.findForUpdate(classId, ids);
        if (lessons.size() != ids.size())
            throw new IllegalArgumentException("Có buổi học không còn tồn tại hoặc không thuộc lớp này. Hãy tải lại lịch");
        if (lessons.stream().anyMatch(Schedule::isTeacherFrozen) || schedules.hasAttendanceHistory(ids))
            throw new IllegalArgumentException("Không thể sửa hoặc xóa buổi đã có dữ liệu điểm danh, đơn của sinh viên hoặc lịch sử phân công");
        return lessons;
    }

    public void updateLessons(UUID id, LessonPatchInput input) {
        int shift = input.shiftDays() == null ? 0 : input.shiftDays();
        if (shift < -365 || shift > 365) throw new IllegalArgumentException("Chỉ có thể dịch lịch tối đa 365 ngày");
        if (input.date() == null && shift == 0 && input.room() == null && input.startTiet() == null && input.endTiet() == null)
            throw new IllegalArgumentException("Vui lòng chọn thông tin cần thay đổi");
        var lessons = lockLessons(id, input.scheduleIds());
        var cc = requireMutableClass(id);
        if (input.date() != null && (lessons.size() != 1 || input.shiftDays() != null))
            throw new IllegalArgumentException("Chỉ chọn ngày cụ thể khi sửa một buổi và không dịch lịch");

        var term = requireTerm(cc.getTermId());
        boolean changePeriods = input.startTiet() != null || input.endTiet() != null;
        var slot = changePeriods ? lessonSlot(input.startTiet(), input.endTiet()) : null;
        var room = input.room() == null ? null : lessonRoom(input.room());
        var proposed = new ArrayList<Schedule>();
        for (var lesson : lessons) {
            var date = input.date() != null ? input.date() : lesson.getDate().plusDays(shift);
            validateLessonDate(term, date);
            var next = Schedule.builder().id(lesson.getId()).courseClassId(id).date(date)
                .roomId(room == null ? lesson.getRoomId() : room.getId())
                .startTiet(lesson.getStartTiet()).endTiet(lesson.getEndTiet())
                .startTime(lesson.getStartTime()).endTime(lesson.getEndTime()).build();
            if (changePeriods) setPeriods(next, input.startTiet(), input.endTiet(), slot);
            proposed.add(next);
        }
        checkLessonBatch(cc, proposed);
        var before = describeLessons(lessons);
        for (int i = 0; i < lessons.size(); i++) {
            var lesson = lessons.get(i);
            var next = proposed.get(i);
            lesson.setDate(next.getDate());
            lesson.setRoomId(next.getRoomId());
            if (changePeriods) setPeriods(lesson, input.startTiet(), input.endTiet(), slot);
        }
        schedules.saveAll(lessons);
        audit(id, "LESSON_UPDATED", "Sửa " + before + " → " + describeLessons(lessons)
            + (room == null ? "" : " · Phòng " + room.getName()));
    }

    public void deleteLessons(UUID id, LessonDeleteInput input) {
        var lessons = lockLessons(id, input.scheduleIds());
        requireMutableClass(id);
        schedules.deleteAll(lessons);
        audit(id, "LESSON_DELETED", "Xóa " + describeLessons(lessons));
    }

    private void checkLessonBatch(CourseClass cc, List<Schedule> proposed) {
        lockTeacher(cc.getTeacherId());
        var roomIds = proposed.stream().map(Schedule::getRoomId).filter(Objects::nonNull).distinct().toList();
        if (!roomIds.isEmpty()) rooms.lockForScheduling(roomIds);
        var replaced = new HashSet<UUID>();
        var byDate = new HashMap<LocalDate, List<Schedule>>();
        for (var lesson : proposed) {
            if (lesson.getId() != null) replaced.add(lesson.getId());
            byDate.computeIfAbsent(lesson.getDate(), date -> new ArrayList<>());
        }
        // Compare the final timetable, not intermediate positions while shifting several lessons.
        var candidates = schedules.findConflictCandidates(cc.getId(), cc.getTeacherId(), roomIds, byDate.keySet());
        for (var other : candidates) {
            if (!replaced.contains(other.getId())) byDate.get(other.getDate()).add(other);
        }
        for (var lesson : proposed) {
            var booked = byDate.get(lesson.getDate());
            checkConflicts(lesson, cc.getTeacherId(), false, booked);
            booked.add(lesson);
        }
        checkStudentSchedules(cc.getId(), enrollments.findByCourseClassId(cc.getId()), proposed);
    }

    private static String describeLessons(List<Schedule> lessons) {
        var details = new StringJoiner(", ");
        for (var lesson : lessons) {
            details.add(lesson.getDate() + " (tiết " + lesson.getStartTiet() + "–" + lesson.getEndTiet() + ")");
        }
        return lessons.size() + " buổi học · " + details;
    }

    public List<Map<String, String>> withdrawn(UUID id) {
        var ids = enrollments.findByCourseClassIdAndStatus(id, "WITHDRAWN").stream()
            .map(Enrollment::getStudentId).toList();
        return students.findAllById(ids).stream().map(s -> Map.of(
            "id", s.getId().toString(), "name", s.getName(), "mssv", s.getMssv())).toList();
    }

    public void restore(UUID classId, UUID studentId) {
        var cc = requireMutableClass(classId);
        requireNoOpenSession(classId);
        var e = enrollments.findById(new EnrollmentId(studentId, classId))
            .filter(row -> "WITHDRAWN".equals(row.getStatus()))
            .orElseThrow(() -> new IllegalArgumentException("Không có đăng ký cần khôi phục"));
        if (cc.getCapacity() != null && enrollments.findByCourseClassId(classId).size() >= cc.getCapacity())
            throw new IllegalArgumentException("Lớp đã đủ sĩ số");
        checkStudentSchedules(classId, List.of(e), schedules.findByCourseClassId(classId));
        e.setStatus("ACTIVE");
        e.setWithdrawnAt(null);
        e.setWithdrawalReason(null);
        enrollments.save(e);
        audit(classId, "ENROLLMENT_RESTORED", students.findById(studentId).orElseThrow().getMssv());
    }

    public void requireActorPassword(String password) {
        if (password == null || password.isBlank() || !encoder.matches(password, access.currentUser().getPasswordHash()))
            throw new IllegalArgumentException("Mật khẩu xác nhận không đúng");
    }

    public void withdraw(UUID classId, UUID studentId, String reason, String password) {
        requireActorPassword(password);
        requireMutableClass(classId); requireNoOpenSession(classId);
        reason = required(reason, 1000, "Lý do rút đăng ký");
        var e = enrollments.findById(new EnrollmentId(studentId, classId)).orElseThrow(() -> new IllegalArgumentException("Sinh viên chưa đăng ký lớp"));
        if ("WITHDRAWN".equals(e.getStatus())) throw new IllegalArgumentException("Đăng ký này đã được rút");
        e.setStatus("WITHDRAWN"); e.setWithdrawnAt(Instant.now()); e.setWithdrawalReason(reason); enrollments.save(e);
        audit(classId, "ENROLLMENT_WITHDRAWN", students.findById(studentId).orElseThrow().getMssv() + " · " + reason);
    }

    private void requireNoOpenSession(UUID id) {
        if (sessions.findByCourseClassId(id).stream().anyMatch(s -> "OPEN".equals(s.getStatus())))
            throw new IllegalArgumentException("Hãy kết thúc phiên điểm danh đang mở trước khi tiếp tục");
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
