package com.aface.attendance.service;

import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import java.time.*;
import java.util.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import static org.junit.jupiter.api.Assertions.*;

@ExtendWith(MockitoExtension.class)
class UniversityServiceTest {
    @Mock AcademicTermRepository terms;
    @Mock CourseClassRepository classes;
    @Mock CourseRepository courses;
    @Mock TeacherRepository teachers;
    @Mock UserRepository users;
    @Mock StudentRepository students;
    @Mock EnrollmentRepository enrollments;
    @Mock AttendanceSessionRepository sessions;
    @Mock ScheduleRepository schedules;
    @Mock RoomRepository rooms;
    @Mock LessonTimeSlotService slots;
    @Mock TeacherAccessService access;
    @Mock NamedParameterJdbcTemplate jdbc;
    @Mock org.springframework.security.crypto.password.PasswordEncoder encoder;
    @InjectMocks UniversityService service;
    final UUID classId=UUID.randomUUID(),termId=UUID.randomUUID(),studentId=UUID.randomUUID();
    final AcademicTerm term=AcademicTerm.builder().id(termId).academicYear("2026-2027").name("HK1").startDate(LocalDate.of(2026,8,1)).endDate(LocalDate.of(2026,12,31)).build();
    final CourseClass cc=CourseClass.builder().id(classId).termId(termId).code("AT101-01").capacity(1).build();

    void mutableClass() {
        when(classes.findById(classId)).thenReturn(Optional.of(cc));
        when(terms.findByIdForUpdate(termId)).thenReturn(Optional.of(term));
        lenient().when(classes.findByIdForUpdate(classId)).thenReturn(Optional.of(cc));
    }
    void student() { when(students.findByMssvIn(Set.of("SV01"))).thenReturn(List.of(Student.builder().id(studentId).mssv("SV01").build())); }
    void actor() { when(access.currentUser()).thenReturn(User.builder().id(UUID.randomUUID()).role("ADMIN").build()); }

    EnrollmentImportService importer() {
        return new EnrollmentImportService(service, students, enrollments, users, encoder);
    }
    EnrollmentImportService.NewStudent newStudent() {
        return new EnrollmentImportService.NewStudent("SV02", "Bình", "CT8", "K8", null);
    }
    void validPassword() {
        when(access.currentUser()).thenReturn(User.builder().id(UUID.randomUUID()).role("ADMIN").passwordHash("admin-hash").build());
        when(encoder.matches("pw", "admin-hash")).thenReturn(true);
    }

    @Test void previewMatchesKnownStudentsEvenWithoutAdministrativeClass() {
        mutableClass();
        when(students.findByMssvIn(Set.of("SV01", "SV02", "SV03"))).thenReturn(List.of(
            Student.builder().id(studentId).mssv("SV01").name("An").className("CT8").courseYear("K8").build(),
            Student.builder().id(UUID.randomUUID()).mssv("SV03").name("Chi").build()));
        when(enrollments.findByCourseClassId(classId)).thenReturn(List.of(Enrollment.builder().studentId(studentId).build()));
        var result = importer().preview(classId, new EnrollmentImportService.PreviewInput(
            List.of(" SV03 ", "SV01", "SV02", "SV03")));
        assertEquals(List.of(
            new EnrollmentImportService.Existing("SV03", "Chi", null, null, false),
            new EnrollmentImportService.Existing("SV01", "An", "CT8", "K8", true)), result.existing());
        assertEquals(List.of("SV02"), result.missing());
        verifyNoInteractions(users, encoder, jdbc);
        verify(students, never()).saveAll(any());
        verify(enrollments, never()).saveAll(any());
    }

    @Test void existingStudentsOnlyNeedNoCreationPassword() {
        mutableClass(); student(); actor();
        var result = importer().confirm(classId, new EnrollmentImportService.ConfirmInput(
            List.of("SV01"), List.of(), "REGULAR", null));
        assertEquals(Map.of("created", 1, "skipped", 0, "newProfiles", 0), result);
        verifyNoInteractions(users, encoder);
        verify(students, never()).saveAll(any());
    }

    @Test void missingOrInvalidPasswordPreventsAllWritesForMixedSelection() {
        actor();
        for (String password : Arrays.asList(null, " ", "wrong")) {
            var input = new EnrollmentImportService.ConfirmInput(List.of("SV01"), List.of(newStudent()), "REGULAR", password);
            assertEquals("Mật khẩu xác nhận không đúng",
                assertThrows(IllegalArgumentException.class, () -> importer().confirm(classId, input)).getMessage());
        }
        verifyNoInteractions(students, users, enrollments, jdbc);
        verify(encoder, never()).encode(any());
    }

    @Test void validPasswordCreatesNewAccountsAndEnrollsSelectedStudents() {
        mutableClass(); validPassword();
        cc.setCapacity(3);
        when(students.findByMssvIn(Set.of("SV01","SV02","SV03"))).thenReturn(List.of(
            Student.builder().id(studentId).mssv("SV01").build()));
        when(encoder.encode("123456")).thenReturn("hash1", "hash2");
        var third = new EnrollmentImportService.NewStudent("SV03", "Chi", null, null, "chi@example.edu");
        var input = new EnrollmentImportService.ConfirmInput(List.of("SV01"), List.of(newStudent(), third), "RETAKE", "pw");
        var result = importer().confirm(classId, input);
        assertEquals(Map.of("created", 3, "skipped", 0, "newProfiles", 2), result);
        var accounts = ArgumentCaptor.<List<User>>captor();
        var profiles = ArgumentCaptor.<List<Student>>captor();
        var roster = ArgumentCaptor.<List<Enrollment>>captor();
        verify(users).saveAll(accounts.capture());
        verify(students).saveAll(profiles.capture());
        verify(enrollments).saveAll(roster.capture());
        assertEquals(2, accounts.getValue().size());
        assertEquals(2, profiles.getValue().size());
        assertEquals(3, roster.getValue().size());
        assertEquals(studentId, roster.getValue().getFirst().getStudentId());
        for (int i = 0; i < 2; i++) {
            var user = accounts.getValue().get(i);
            var profile = profiles.getValue().get(i);
            assertEquals(profile.getMssv(), user.getUsername());
            assertEquals("STUDENT", user.getRole());
            assertEquals("hash" + (i+1), user.getPasswordHash());
            assertEquals(user.getId(), profile.getUserId());
            assertEquals(i == 0 ? "SV02@actvn.edu.vn" : "chi@example.edu", profile.getEmail());
            assertEquals(profile.getEmail(), user.getEmail());
            assertEquals(profile.getId(), roster.getValue().get(i+1).getStudentId());
        }
        assertTrue(roster.getValue().stream().allMatch(e ->
            "RETAKE".equals(e.getStudyType()) && classId.equals(e.getCourseClassId())));
    }

    @Test void rejectsProfileConflictsAndInvalidRows() {
        var duplicates = new EnrollmentImportService.ConfirmInput(List.of(" SV02 "), List.of(newStudent()), null, "pw");
        var incomplete = new EnrollmentImportService.NewStudent("SV03", " ", null, null, null);
        assertThrows(IllegalArgumentException.class, () -> importer().confirm(classId, duplicates));
        assertThrows(IllegalArgumentException.class, () -> importer().confirm(classId,
            new EnrollmentImportService.ConfirmInput(List.of(), List.of(incomplete), null, "pw")));
        assertThrows(IllegalArgumentException.class, () -> importer().preview(classId,
            new EnrollmentImportService.PreviewInput(Collections.nCopies(1001,"SV02"))));
        verifyNoInteractions(students, users, enrollments, jdbc, encoder);
    }

    @Test void staleOrOverCapacityConfirmCreatesNoAccounts() {
        mutableClass(); validPassword();
        var input = new EnrollmentImportService.ConfirmInput(List.of("SV01"), List.of(newStudent()), "REGULAR", "pw");
        var known = Student.builder().id(studentId).mssv("SV01").build();
        var stale = Student.builder().id(UUID.randomUUID()).mssv("SV02").build();
        when(students.findByMssvIn(Set.of("SV01","SV02"))).thenReturn(List.of(known, stale)).thenReturn(List.of(known));
        assertTrue(assertThrows(IllegalArgumentException.class, () -> importer().confirm(classId, input)).getMessage().contains("SV02"));
        assertTrue(assertThrows(IllegalArgumentException.class, () -> importer().confirm(classId, input)).getMessage().contains("sức chứa"));
        verify(users, never()).saveAll(any());
        verify(students, never()).saveAll(any());
        verify(enrollments, never()).saveAll(any());
        verifyNoInteractions(jdbc);
    }

    @Test void createsTeacherWithLinkedAccountAndEncodedInitialPassword() {
        when(encoder.encode("password")).thenReturn("encoded");
        service.createTeacher(new UniversityService.TeacherInput(" GV_01 ", " An ", "an@example.edu", " 0901234567 ", "password"));
        var account = ArgumentCaptor.forClass(User.class);
        var profile = ArgumentCaptor.forClass(Teacher.class);
        verify(users).save(account.capture());
        verify(teachers).save(profile.capture());
        User user = account.getValue();
        Teacher teacher = profile.getValue();
        assertNotNull(user.getId());
        assertEquals(user.getId(), teacher.getUserId());
        assertEquals("GV_01", user.getUsername());
        assertEquals("TEACHER", user.getRole());
        assertTrue(user.getEnabled());
        assertEquals("encoded", user.getPasswordHash());
        assertEquals("GV_01", teacher.getCode());
        assertEquals("An", teacher.getName());
        assertEquals("an@example.edu", teacher.getEmail());
        assertEquals("0901234567", teacher.getPhone());
        assertEquals(teacher.getEmail(), user.getEmail());
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "  "})
    void teacherEmailAndPhoneAreOptional(String phone) {
        when(encoder.encode("password")).thenReturn("encoded");
        service.createTeacher(new UniversityService.TeacherInput("GV-1", "An", "", phone, "password"));
        verify(users).save(argThat(user -> user.getEmail() == null));
        verify(teachers).save(argThat(teacher -> teacher.getEmail() == null && teacher.getPhone() == null));
        verify(teachers, never()).existsByEmailIgnoreCase(any());
    }

    @ParameterizedTest
    @ValueSource(strings = {"email", "username", "code", "hidden"})
    void rejectsTeacherIdentityConflictsWithoutOverwritingProfilesOrAccounts(String conflict) {
        var input = new UniversityService.TeacherInput("GV1", "An", "an@example.edu", null, "password");
        switch (conflict) {
            case "email" -> when(teachers.existsByEmailIgnoreCase("an@example.edu")).thenReturn(true);
            case "username" -> when(users.existsByUsername("GV1")).thenReturn(true);
            case "code" -> when(teachers.existsByCode("GV1")).thenReturn(true);
            case "hidden" -> when(teachers.hasHiddenIdentity("GV1", "an@example.edu")).thenReturn(true);
        }
        assertThrows(IllegalArgumentException.class, () -> service.createTeacher(input));
        verify(users, never()).save(any());
        verify(teachers, never()).save(any());
        verifyNoInteractions(encoder);
    }

    @Test void rejectsInvalidTeacherProfilesAndMissingOrInvalidPasswords() {
        for (String code : List.of(" ", "GV 1", "G".repeat(31)))
            assertThrows(IllegalArgumentException.class, () -> service.createTeacher(
                new UniversityService.TeacherInput(code, "An", null, null, "password")));
        assertThrows(IllegalArgumentException.class, () -> service.createTeacher(
            new UniversityService.TeacherInput("GV1", " ", null, null, "password")));
        assertThrows(IllegalArgumentException.class, () -> service.createTeacher(
            new UniversityService.TeacherInput("GV1", "An", null, "1".repeat(31), "password")));
        for (String password : Arrays.asList(null, "short", "        ", "ấ".repeat(25)))
            assertThrows(IllegalArgumentException.class, () -> service.createTeacher(
                new UniversityService.TeacherInput("GV1", "An", null, null, password)));
        verify(users, never()).save(any());
        verify(teachers, never()).save(any());
        verifyNoInteractions(encoder);
    }

    @Test void directoryCreatesStudentWithEncodedDefaultPasswordAndNoEnrollment() {
        when(encoder.encode("123456")).thenReturn("encoded-default");
        when(users.save(any(User.class))).thenAnswer(call -> call.getArgument(0));
        service.createStudent(new UniversityService.StudentInput("SV01","An","A","K1",null,null,null,null));
        verify(users).save(argThat(user -> "SV01".equals(user.getUsername())
            && "STUDENT".equals(user.getRole()) && "encoded-default".equals(user.getPasswordHash())));
        verify(students).save(argThat(student -> "SV01".equals(student.getMssv())
            && "A".equals(student.getClassName()) && "K1".equals(student.getCourseYear())));
        verifyNoInteractions(enrollments);
    }

    @Test void defaultDoesNotReplaceInvalidCustomPasswordsOrMissingCoursePasswords() {
        assertThrows(IllegalArgumentException.class, () -> service.createStudent(
            new UniversityService.StudentInput("SV01","An","A","K1",null,"short",null,null)));
        assertThrows(IllegalArgumentException.class, () -> service.createStudent(
            new UniversityService.StudentInput("SV01","An","A","K1",null,null,classId,"REGULAR")));
        verify(users, never()).save(any());
    }

    @Test void createsStudentAndEnrollsInCourse() {
        mutableClass();
        actor();
        when(encoder.encode("password")).thenReturn("hash");
        when(users.save(any(User.class))).thenAnswer(call -> call.getArgument(0));
        when(students.save(any(Student.class))).thenAnswer(call -> {
            Student saved = call.getArgument(0);
            when(students.findByMssvIn(Set.of(saved.getMssv()))).thenReturn(List.of(saved));
            return saved;
        });
        service.createStudent(new UniversityService.StudentInput("SV01","An","A","K1",null,"password",classId,"RETAKE"));
        verify(users).save(argThat(u -> "hash".equals(u.getPasswordHash()) && "STUDENT".equals(u.getRole())));
        verify(students).save(argThat(s -> "A".equals(s.getClassName()) && s.getUserId()!=null));
        verify(enrollments).saveAll(anyList());
    }

    @Test void rejectsDuplicateStudentBeforeCreatingAccount() {
        when(students.existsByMssv("SV01")).thenReturn(true);
        assertThrows(IllegalArgumentException.class, () -> service.createStudent(
            new UniversityService.StudentInput("SV01","An","A","K1",null,"password",null,null)));
        verifyNoInteractions(users);
    }

    @Test void changingGroupNeedsConfirmationAndLeavesCoursesAlone() {
        var student = Student.builder().id(studentId).className("A").courseYear("K1").build();
        when(students.findById(studentId)).thenReturn(Optional.of(student));
        assertThrows(IllegalArgumentException.class, () -> service.assignGroup(studentId,
            new UniversityService.GroupInput("B","K2",false)));
        assertEquals("A",student.getClassName());
        service.assignGroup(studentId, new UniversityService.GroupInput("B","K2",true));
        assertEquals("B",student.getClassName());
        assertEquals("K2",student.getCourseYear());
        verifyNoInteractions(enrollments);
    }

    @Test void checksStudentsWhenEnrollingRestoringAndSchedulingAcrossRooms() {
        mutableClass();
        student();
        var date = LocalDate.of(2026, 9, 1);
        var lesson = Schedule.builder().courseClassId(classId).date(date).roomId(UUID.randomUUID())
            .startTiet(3).endTiet(5).build();
        var other = Schedule.builder().courseClassId(UUID.randomUUID()).date(date).roomId(UUID.randomUUID())
            .startTiet(1).endTiet(3).build();
        var booked = mock(ScheduleRepository.StudentLesson.class);
        when(booked.getMssv()).thenReturn("SV01");
        when(booked.getClassCode()).thenReturn("B02");
        when(booked.getLesson()).thenReturn(other);
        when(schedules.findByCourseClassId(classId)).thenReturn(List.of(lesson));
        when(schedules.findStudentLessons(List.of(studentId), classId, Set.of(date))).thenReturn(List.of(booked));
        var input = new UniversityService.EnrollmentInput(List.of("SV01"), "REGULAR");
        var error = assertThrows(IllegalArgumentException.class, () -> service.enroll(classId, input));
        assertTrue(error.getMessage().contains("SV01 trùng lịch với lớp B02"));
        verify(enrollments, never()).saveAll(any());

        var withdrawn = Enrollment.builder().studentId(studentId).courseClassId(classId).status("WITHDRAWN").build();
        when(enrollments.findById(new EnrollmentId(studentId, classId))).thenReturn(Optional.of(withdrawn));
        assertThrows(IllegalArgumentException.class, () -> service.restore(classId, studentId));
        assertEquals("WITHDRAWN", withdrawn.getStatus());

        when(enrollments.findByCourseClassId(classId)).thenReturn(List.of(
            Enrollment.builder().studentId(studentId).courseClassId(classId).build()));
        when(schedules.findByDate(date)).thenReturn(List.of(other));
        assertThrows(IllegalArgumentException.class, () -> service.checkNewLesson(lesson, null));
        lesson.setStartTiet(4);
        assertDoesNotThrow(() -> service.checkNewLesson(lesson, null));
    }

    @Test void preventsTeacherOverlapAcrossClassesAndReassignment() {
        var date = LocalDate.now(AttendancePolicyService.ZONE).plusDays(1);
        var teacher = UUID.randomUUID();
        var other = CourseClass.builder().id(UUID.randomUUID()).teacherId(teacher).code("B02").build();
        var booked = Schedule.builder().courseClassId(other.getId()).date(date).startTiet(1).endTiet(3)
            .startTime(LocalTime.of(7, 0)).endTime(LocalTime.of(9, 30)).build();
        var lesson = Schedule.builder().courseClassId(classId).date(date).startTiet(3).endTiet(5).build();
        when(teachers.findByIdForUpdate(teacher)).thenReturn(Optional.of(new Teacher()));
        when(schedules.findByDate(date)).thenReturn(List.of(booked));
        when(classes.findById(other.getId())).thenReturn(Optional.of(other));
        when(schedules.findByCourseClassId(classId)).thenReturn(List.of(lesson));
        var error = assertThrows(IllegalArgumentException.class, () -> service.checkNewLesson(lesson, teacher));
        assertTrue(error.getMessage().contains("giảng viên với lớp B02"));
        assertThrows(IllegalArgumentException.class, () -> service.changeTeacher(cc, teacher));
        lesson.setStartTiet(4);
        lesson.setStartTime(LocalTime.of(9, 15));
        lesson.setEndTime(LocalTime.of(11, 0));
        assertThrows(IllegalArgumentException.class, () -> service.checkNewLesson(lesson, teacher));
        lesson.setStartTime(booked.getEndTime());
        assertDoesNotThrow(() -> service.checkNewLesson(lesson, teacher));
    }

    @Test void handoverPreservesPastLessonsAndSessionsAcrossMultipleChanges() {
        actor();
        var today = LocalDate.now(AttendancePolicyService.ZONE);
        var oldId = UUID.randomUUID();
        var newId = UUID.randomUUID();
        cc.setTeacherId(oldId);
        when(teachers.findHistoricalName(oldId)).thenReturn(Optional.of("Thầy An"));
        when(teachers.findByIdForUpdate(newId)).thenReturn(Optional.of(Teacher.builder().id(newId).name("Cô Hà").build()));
        var past = Schedule.builder().id(UUID.randomUUID()).date(today.minusDays(1)).build();
        var opened = Schedule.builder().id(UUID.randomUUID()).date(today).build();
        var future = Schedule.builder().id(UUID.randomUUID()).date(today.plusDays(1)).build();
        when(schedules.findByCourseClassId(classId)).thenReturn(List.of(past, opened, future));
        when(sessions.findByCourseClassId(classId)).thenReturn(List.of(
            AttendanceSession.builder().scheduleId(opened.getId()).status("CLOSED").build()));

        service.changeTeacher(cc, newId);
        assertEquals(newId, cc.getTeacherId());
        service.changeTeacher(cc, null);
        assertNull(cc.getTeacherId());
        for (var lesson : List.of(past, opened)) {
            assertTrue(lesson.isTeacherFrozen());
            assertEquals(oldId, lesson.getLessonTeacherId());
            assertEquals("Thầy An", lesson.getLessonTeacherName());
        }
        assertFalse(future.isTeacherFrozen());
        verify(schedules).findByDate(future.getDate());
        verify(schedules, never()).findByDate(past.getDate());
        verify(schedules, never()).findByDate(today);
        verify(jdbc).update(contains("academic_audit"), argThat((Map<String, ?> p) ->
            "TEACHER_CHANGED".equals(p.get("action")) && p.get("details").toString().contains("Thầy An → Cô Hà")));
    }

    @Test void laterAssignmentDoesNotClaimPreviouslyUnassignedLessons() {
        actor();
        var past = Schedule.builder().date(LocalDate.now(AttendancePolicyService.ZONE).minusDays(1)).build();
        var teacher = UUID.randomUUID();
        when(teachers.findByIdForUpdate(teacher)).thenReturn(Optional.of(new Teacher()));
        when(schedules.findByCourseClassId(classId)).thenReturn(List.of(past));
        service.changeTeacher(cc, teacher);
        assertTrue(past.isTeacherFrozen());
        assertNull(past.getLessonTeacherId());
        assertNull(past.getLessonTeacherName());
    }

    @Test void completionBlocksSettingsAndLessonsUntilExplicitlyReopened() {
        mutableClass();
        actor();
        var input = new UniversityService.ClassInput(termId, "X", "AT101", "Course", null, 50, 20);
        service.setCompleted(classId, true);
        assertTrue(cc.isArchived());
        assertThrows(IllegalArgumentException.class, () -> service.saveClass(classId, input));
        assertThrows(IllegalArgumentException.class, () -> service.addLesson(classId,
            new UniversityService.LessonInput(term.getStartDate(), "A01", 1, 3)));
        verify(classes, never()).saveAndFlush(any());
        term.setClosed(true);
        assertThrows(IllegalArgumentException.class, () -> service.setCompleted(classId, false));
        assertTrue(cc.isArchived());
        term.setClosed(false);
        service.setCompleted(classId, false);
        assertFalse(cc.isArchived());
        assertSame(cc, service.requireMutableClass(classId));
    }

    @Test void cannotCompleteWithAnOpenSession() {
        mutableClass();
        when(sessions.findByCourseClassId(classId)).thenReturn(List.of(AttendanceSession.builder().status("OPEN").build()));
        assertThrows(IllegalArgumentException.class, () -> service.setCompleted(classId, true));
        assertFalse(cc.isArchived());
    }

    @Test void createsMissingRoomWithLesson() {
        mutableClass();
        actor();
        when(rooms.save(any(Room.class))).thenAnswer(call -> call.getArgument(0));
        service.addLesson(classId, new UniversityService.LessonInput(LocalDate.of(2026,9,1), " A101 ", 1, 3));
        var room = ArgumentCaptor.forClass(Room.class);
        verify(rooms).save(room.capture());
        assertEquals("A101", room.getValue().getName());
        assertEquals(100, room.getValue().getRadiusM());
        assertNotNull(room.getValue().getId());
        verify(schedules).save(argThat(lesson -> room.getValue().getId().equals(lesson.getRoomId())));
    }

    @Test void reusesExistingRoomWithLesson() {
        mutableClass();
        actor();
        var room = Room.builder().id(UUID.randomUUID()).name("A101").build();
        when(rooms.findByName("A101")).thenReturn(Optional.of(room));
        service.addLesson(classId, new UniversityService.LessonInput(LocalDate.of(2026,9,1), "A101", 1, 3));
        verify(rooms, never()).save(any());
        verify(schedules).save(argThat(lesson -> room.getId().equals(lesson.getRoomId())));
    }

    Schedule lessonOn(LocalDate date) {
        return Schedule.builder().id(UUID.randomUUID()).courseClassId(classId).roomId(UUID.randomUUID())
            .date(date).startTiet(1).endTiet(3).startTime(LocalTime.of(7, 0)).endTime(LocalTime.of(9, 30)).build();
    }

    List<UUID> selectLessons(Schedule... lessons) {
        var ids = Arrays.stream(lessons).map(Schedule::getId).toList();
        when(schedules.findForUpdate(classId, ids)).thenReturn(List.of(lessons));
        return ids;
    }

    @Test void addsAllLessonDatesInOneBatch() {
        mutableClass(); actor();
        var dates = List.of(term.getStartDate(), term.getStartDate().plusWeeks(1));
        var room = Room.builder().id(UUID.randomUUID()).name("A101").build();
        when(rooms.findByName("A101")).thenReturn(Optional.of(room));
        service.addLessons(classId, new UniversityService.LessonBatchInput(dates, "A101", 1, 3));
        var added = ArgumentCaptor.<List<Schedule>>captor();
        verify(schedules).saveAll(added.capture());
        assertEquals(dates, added.getValue().stream().map(Schedule::getDate).sorted().toList());
        assertTrue(added.getValue().stream().allMatch(s -> classId.equals(s.getCourseClassId())
            && room.getId().equals(s.getRoomId()) && s.getStartTiet() == 1 && s.getEndTiet() == 3));
    }

    @Test void conflictOnSecondDateRejectsEntireBatch() {
        mutableClass();
        var dates = List.of(term.getStartDate(), term.getStartDate().plusWeeks(1));
        var room = Room.builder().id(UUID.randomUUID()).name("A101").build();
        when(rooms.findByName("A101")).thenReturn(Optional.of(room));
        when(schedules.findConflictCandidates(classId, null, List.of(room.getId()), Set.copyOf(dates)))
            .thenReturn(List.of(lessonOn(dates.getLast())));
        assertThrows(IllegalArgumentException.class, () -> service.addLessons(classId,
            new UniversityService.LessonBatchInput(dates, "A101", 3, 5)));
        verify(schedules, never()).saveAll(any());
        verifyNoInteractions(jdbc);
    }

    @Test void rejectsEmptyDuplicateAndOutOfTermLessonDatesBeforeSaving() {
        mutableClass();
        actor();
        var empty = new UniversityService.LessonBatchInput(List.of(), "A101", 1, 3);
        var duplicate = new UniversityService.LessonBatchInput(
            List.of(term.getStartDate(), term.getStartDate()), "A101", 1, 3);
        var outsideTerm = new UniversityService.LessonBatchInput(
            List.of(term.getEndDate().plusDays(1)), "A101", 1, 3);

        assertThrows(IllegalArgumentException.class, () -> service.addLessons(classId, empty));
        assertThrows(IllegalArgumentException.class, () -> service.addLessons(classId, duplicate));
        assertThrows(IllegalArgumentException.class, () -> service.addLessons(classId, outsideTerm));
        verify(schedules, never()).save(any());
        verify(schedules, never()).saveAll(any());
    }

    @Test void rejectsInvalidLessonPeriodBeforeCreatingRoomOrSchedule() {
        mutableClass();
        actor();

        assertThrows(IllegalArgumentException.class, () -> service.addLesson(classId,
            new UniversityService.LessonInput(term.getStartDate(), "A101", 0, 3)));
        assertThrows(IllegalArgumentException.class, () -> service.addLesson(classId,
            new UniversityService.LessonInput(term.getStartDate(), "A101", 4, 3)));
        assertThrows(IllegalArgumentException.class, () -> service.addLesson(classId,
            new UniversityService.LessonInput(term.getStartDate(), "A101", 1, 21)));

        verifyNoInteractions(rooms, schedules);
    }

    @Test void overlappingPeriodEndpointsConflictEvenWhenRoomIsDifferent() {
        var date = LocalDate.of(2026, 9, 1);
        var booked = Schedule.builder().id(UUID.randomUUID()).courseClassId(UUID.randomUUID())
            .roomId(UUID.randomUUID()).date(date).startTiet(1).endTiet(3).build();
        var candidate = Schedule.builder().courseClassId(classId).roomId(UUID.randomUUID())
            .date(date).startTiet(3).endTiet(5).build();
        when(schedules.findByDate(date)).thenReturn(List.of(booked));

        var error = assertThrows(IllegalArgumentException.class, () -> service.checkNewLesson(candidate, null));

        assertTrue(error.getMessage().contains("trùng lịch lớp"));
        verify(classes).findById(booked.getCourseClassId());
    }

    @Test void roomConflictUsesClockTimesWhenPeriodRangesDoNotOverlap() {
        var date = LocalDate.of(2026, 9, 1);
        var roomId = UUID.randomUUID();
        var booked = Schedule.builder().id(UUID.randomUUID()).courseClassId(UUID.randomUUID())
            .roomId(roomId).date(date).startTiet(1).endTiet(2)
            .startTime(LocalTime.of(7, 0)).endTime(LocalTime.of(9, 0)).build();
        var candidate = Schedule.builder().courseClassId(classId).roomId(roomId).date(date)
            .startTiet(3).endTiet(4).startTime(LocalTime.of(8, 30)).endTime(LocalTime.of(10, 0)).build();
        when(schedules.findByDate(date)).thenReturn(List.of(booked));

        var error = assertThrows(IllegalArgumentException.class, () -> service.checkNewLesson(candidate, null));

        assertTrue(error.getMessage().contains("trùng lịch phòng"));
        assertTrue(error.getMessage().contains("07:00-09:00"));
    }

    @Test void adjacentClockTimesDoNotConflictForRoomOrTeacher() {
        var date = LocalDate.of(2026, 9, 1);
        var teacherId = UUID.randomUUID();
        var roomId = UUID.randomUUID();
        var bookedClassId = UUID.randomUUID();
        var booked = Schedule.builder().id(UUID.randomUUID()).courseClassId(bookedClassId)
            .roomId(roomId).date(date).startTiet(1).endTiet(2)
            .startTime(LocalTime.of(7, 0)).endTime(LocalTime.of(9, 0)).build();
        var candidate = Schedule.builder().courseClassId(classId).roomId(roomId).date(date)
            .startTiet(3).endTiet(4).startTime(LocalTime.of(9, 0)).endTime(LocalTime.of(10, 0)).build();
        when(schedules.findByDate(date)).thenReturn(List.of(booked));
        when(classes.findById(bookedClassId)).thenReturn(Optional.of(CourseClass.builder()
            .id(bookedClassId).teacherId(teacherId).build()));

        assertDoesNotThrow(() -> service.checkNewLesson(candidate, teacherId));
    }

    @Test void studentClockTimeConflictIsRejectedAcrossDifferentPeriods() {
        var date = LocalDate.of(2026, 9, 1);
        var candidate = Schedule.builder().courseClassId(classId).date(date)
            .startTiet(4).endTiet(5).startTime(LocalTime.of(9, 0)).endTime(LocalTime.of(10, 30)).build();
        var other = Schedule.builder().courseClassId(UUID.randomUUID()).date(date)
            .startTiet(1).endTiet(2).startTime(LocalTime.of(8, 30)).endTime(LocalTime.of(9, 30)).build();
        var booked = mock(ScheduleRepository.StudentLesson.class);
        when(enrollments.findByCourseClassId(classId)).thenReturn(List.of(
            Enrollment.builder().studentId(studentId).courseClassId(classId).build()));
        when(schedules.findByDate(date)).thenReturn(List.of());
        when(schedules.findStudentLessons(List.of(studentId), classId, Set.of(date))).thenReturn(List.of(booked));
        when(booked.getLesson()).thenReturn(other);
        when(booked.getMssv()).thenReturn("SV01");
        when(booked.getClassCode()).thenReturn("B02");

        var error = assertThrows(IllegalArgumentException.class, () -> service.checkNewLesson(candidate, null));

        assertTrue(error.getMessage().contains("SV01 trùng lịch với lớp B02"));
        verify(students).lockForScheduling(List.of(studentId));
    }

    @Test void shiftsLessonsTogetherIgnoringDatesVacatedByTheSameSelection() {
        mutableClass(); actor();
        var date = term.getStartDate();
        var first = lessonOn(date);
        var second = lessonOn(date.plusWeeks(1));
        var ids = selectLessons(first, second);
        when(schedules.findConflictCandidates(classId, null, List.of(first.getRoomId(), second.getRoomId()),
            Set.of(date.plusWeeks(1), date.plusWeeks(2)))).thenReturn(List.of(second));
        service.updateLessons(classId, new UniversityService.LessonPatchInput(ids, null, 7, null, null, null));
        assertEquals(date.plusWeeks(1), first.getDate());
        assertEquals(date.plusWeeks(2), second.getDate());
        assertEquals(LocalTime.of(7, 0), first.getStartTime());
    }

    @ParameterizedTest
    @ValueSource(booleans = {true, false})
    void changingPeriodsReplacesOrClearsPreviousTimes(boolean configured) {
        mutableClass(); actor();
        var lesson = lessonOn(term.getStartDate());
        var ids = selectLessons(lesson);
        var slot = LessonTimeSlot.builder().startTiet(4).endTiet(6)
            .startTime(LocalTime.of(9, 45)).endTime(LocalTime.of(12, 15)).build();
        if (configured) when(slots.find(4, 6)).thenReturn(Optional.of(slot));
        service.updateLessons(classId, new UniversityService.LessonPatchInput(ids, term.getEndDate(), null, null, 4, 6));
        assertEquals(term.getEndDate(), lesson.getDate());
        assertEquals(4, lesson.getStartTiet());
        assertEquals(6, lesson.getEndTiet());
        assertEquals(configured ? slot.getStartTime() : null, lesson.getStartTime());
        assertEquals(configured ? slot.getEndTime() : null, lesson.getEndTime());
    }

    @Test void attendanceHistoryBlocksBothEditsAndDeletionForTheWholeSelection() {
        var first = lessonOn(term.getStartDate());
        var ids = selectLessons(first, lessonOn(term.getStartDate().plusWeeks(1)));
        when(schedules.hasAttendanceHistory(ids)).thenReturn(true);
        assertThrows(IllegalArgumentException.class, () -> service.updateLessons(classId,
            new UniversityService.LessonPatchInput(ids, null, 1, null, null, null)));
        assertThrows(IllegalArgumentException.class, () -> service.deleteLessons(classId,
            new UniversityService.LessonDeleteInput(ids)));
        assertEquals(term.getStartDate(), first.getDate());
        verify(schedules, times(2)).hasAttendanceHistory(ids);
        verify(schedules, never()).saveAll(any());
        verify(schedules, never()).deleteAll(anyList());
        verifyNoInteractions(jdbc);
    }

    @Test void deletesOnlySelectedLessonsWithoutHistory() {
        mutableClass(); actor();
        var first = lessonOn(term.getStartDate());
        var second = lessonOn(term.getEndDate());
        var ids = selectLessons(first, second);
        service.deleteLessons(classId, new UniversityService.LessonDeleteInput(ids));
        verify(schedules).deleteAll(List.of(first, second));
    }

    @Test void createsTermWithTrimmedFieldsAndRejectsDuplicates() {
        var input = new UniversityService.TermInput(" 2026-2027 ", " HK1 ", LocalDate.of(2026,9,1), LocalDate.of(2027,1,1));
        when(terms.save(any(AcademicTerm.class))).thenAnswer(call -> call.getArgument(0));
        var saved = service.createTerm(input);
        assertEquals("2026-2027", saved.getAcademicYear());
        assertEquals("HK1", saved.getName());
        when(terms.existsByAcademicYearAndName("2026-2027","HK1")).thenReturn(true);
        assertThrows(IllegalArgumentException.class, () -> service.createTerm(input));
    }

    @Test void rejectsInvalidOrExcessivelyLongTermDates() {
        assertThrows(IllegalArgumentException.class,()->UniversityService.validateDates(null,LocalDate.now()));
        assertThrows(IllegalArgumentException.class,()->UniversityService.validateDates(LocalDate.now(),LocalDate.now().minusDays(1)));
        assertThrows(IllegalArgumentException.class,()->UniversityService.validateDates(LocalDate.now(),LocalDate.now().plusYears(3)));
    }
    @Test void closedTermCannotReceiveEnrollments() {
        mutableClass(); term.setClosed(true);
        assertThrows(IllegalArgumentException.class,()->service.enroll(classId,new UniversityService.EnrollmentInput(List.of("SV01"),"REGULAR")));
        verifyNoInteractions(enrollments,students);
    }
    @Test void rejectsRosterChangesWhileAttendanceIsOpen() {
        mutableClass(); when(sessions.findByCourseClassId(classId)).thenReturn(List.of(AttendanceSession.builder().status("OPEN").build()));
        assertThrows(IllegalArgumentException.class,()->service.enroll(classId,new UniversityService.EnrollmentInput(List.of("SV01"),"REGULAR")));
        verifyNoInteractions(enrollments,students);
    }
    @Test void capacityIsCheckedBeforeSavingAnyEnrollment() {
        mutableClass(); student(); when(enrollments.findByCourseClassId(classId)).thenReturn(List.of(Enrollment.builder().studentId(UUID.randomUUID()).build()));
        assertThrows(IllegalArgumentException.class,()->service.enroll(classId,new UniversityService.EnrollmentInput(List.of("SV01"),"RETAKE")));
        verify(enrollments,never()).saveAll(any()); verifyNoInteractions(jdbc);
    }
    @Test void retakeUsesSameStudentAndDifferentOfferingWithoutCreatingStudent() {
        mutableClass(); student(); actor();
        var result=service.enroll(classId,new UniversityService.EnrollmentInput(List.of("SV01"," SV01 "),"RETAKE"));
        assertEquals(1,result.get("created"));
        verify(enrollments).saveAll(argThat(rows->{var e=rows.iterator().next();return e.getStudentId().equals(studentId)&&e.getCourseClassId().equals(classId)&&e.getStudyType().equals("RETAKE");}));
        verify(students,never()).save(any());
    }
    @Test void duplicateEnrollmentIsIdempotentAndDoesNotRewriteStudyType() {
        mutableClass(); student();
        var e=Enrollment.builder().studentId(studentId).courseClassId(classId).studyType("REGULAR").build();
        when(enrollments.findByCourseClassId(classId)).thenReturn(List.of(e));
        var result=service.enroll(classId,new UniversityService.EnrollmentInput(List.of("SV01"),"RETAKE"));
        assertEquals(0,result.get("created"));assertEquals(1,result.get("skipped"));assertEquals("REGULAR",e.getStudyType());
    }
    @Test void withdrawalPreservesEnrollmentAndRequiresReason() {
        mutableClass();
        assertThrows(IllegalArgumentException.class,()->service.withdraw(classId,studentId,"  ",null));
        var e=Enrollment.builder().studentId(studentId).courseClassId(classId).build();
        when(enrollments.findById(new EnrollmentId(studentId,classId))).thenReturn(Optional.of(e));
        when(students.findById(studentId)).thenReturn(Optional.of(Student.builder().mssv("SV01").build()));actor();
        when(encoder.matches(anyString(),isNull())).thenAnswer(call -> "pw".equals(call.getArgument(0)));
        assertThrows(IllegalArgumentException.class,()->service.withdraw(classId,studentId,"  ","pw"));
        assertThrows(IllegalArgumentException.class,()->service.withdraw(classId,studentId,"Chuyen lop","bad"));
        service.withdraw(classId,studentId,"Chuyen lop","pw");
        assertEquals("WITHDRAWN",e.getStatus());assertNotNull(e.getWithdrawnAt());
        verify(enrollments).save(e);verify(enrollments,never()).delete(any());
        service.restore(classId,studentId);
        assertEquals("ACTIVE",e.getStatus());
        assertNull(e.getWithdrawnAt());
        assertNull(e.getWithdrawalReason());
    }
    @Test void withdrawnEnrollmentCanBeReactivatedWithoutDeletingHistory() {
        mutableClass();student();actor();
        var e=Enrollment.builder().studentId(studentId).courseClassId(classId).status("WITHDRAWN").withdrawnAt(Instant.now()).withdrawalReason("Old reason").build();
        when(enrollments.findByCourseClassIdAndStatus(classId, "WITHDRAWN")).thenReturn(List.of(e));
        service.enroll(classId,new UniversityService.EnrollmentInput(List.of("SV01"),"IMPROVEMENT"));
        assertEquals("ACTIVE",e.getStatus());assertEquals("IMPROVEMENT",e.getStudyType());assertNull(e.getWithdrawnAt());
    }
    @Test void lessonDateMustBelongToSelectedTerm() {
        when(terms.findByIdForUpdate(termId)).thenReturn(Optional.of(term));
        assertThrows(IllegalArgumentException.class,()->service.requireScheduleTerm(termId,LocalDate.of(2027,1,1)));
        assertDoesNotThrow(()->service.requireScheduleTerm(termId,term.getStartDate()));
        assertDoesNotThrow(()->service.requireScheduleTerm(termId,term.getEndDate()));
    }
    @Test void sameCodeInSameTermIsRejected() {
        when(terms.findByIdForUpdate(termId)).thenReturn(Optional.of(term));
        when(classes.findByCodeAndTermId(cc.getCode(),termId)).thenReturn(Optional.of(cc));
        assertThrows(IllegalArgumentException.class,()->service.saveClass(null,new UniversityService.ClassInput(termId,cc.getCode(),"AT101","Course",null,50,20)));
        verify(classes,never()).saveAndFlush(any());
    }
    @Test void autoOpeningSkipsArchivedAndClosedTerms() {
        mutableClass();term.setClosed(true);assertFalse(service.canAutoOpen(classId));
        term.setClosed(false);cc.setArchived(true);assertFalse(service.canAutoOpen(classId));
    }
}
