package com.aface.attendance.repository;

import com.aface.attendance.entity.Schedule;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.Optional;
import java.util.UUID;
import java.util.List;
import java.util.Set;
import java.time.LocalDate;

public interface ScheduleRepository extends JpaRepository<Schedule, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Schedule s where s.id = :id")
    Optional<Schedule> findByIdForUpdate(@Param("id") UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Schedule s where s.courseClassId = :classId and s.id in :ids order by s.id")
    List<Schedule> findForUpdate(@Param("classId") UUID classId, @Param("ids") Collection<UUID> ids);

    @Query(value = """
        select exists(select 1 from attendance_sessions where schedule_id in (:ids))
            or exists(select 1 from attendance_requests where schedule_id in (:ids))
            or exists(select 1 from face_scan_sessions where schedule_id in (:ids))
        """, nativeQuery = true)
    boolean hasAttendanceHistory(@Param("ids") Collection<UUID> ids);

    List<Schedule> findByCourseClassId(UUID courseClassId);
    interface StudentLesson {
        String getMssv();
        String getClassCode();
        Schedule getLesson();
    }

    @Query("""
        select student.mssv as mssv, c.code as classCode, s as lesson
        from Enrollment e join Student student on student.id = e.studentId
        join CourseClass c on c.id = e.courseClassId
        join Schedule s on s.courseClassId = c.id
        where e.status = 'ACTIVE' and e.studentId in :ids
          and c.id <> :classId and s.date in :dates
        order by s.date, s.startTiet, student.mssv
        """)
    List<StudentLesson> findStudentLessons(@Param("ids") List<UUID> ids, @Param("classId") UUID classId,
                                           @Param("dates") Set<LocalDate> dates);

    List<Schedule> findByDate(LocalDate date);
    @Query("""
        select s from Schedule s join CourseClass c on c.id = s.courseClassId
        where s.date in :dates and (
            s.courseClassId = :classId or s.roomId in :roomIds
            or (s.teacherFrozen = true and s.lessonTeacherId = :teacherId)
            or (s.teacherFrozen = false and c.teacherId = :teacherId)
        )
        """)
    List<Schedule> findConflictCandidates(@Param("classId") UUID classId, @Param("teacherId") UUID teacherId,
                                          @Param("roomIds") Collection<UUID> roomIds,
                                          @Param("dates") Collection<LocalDate> dates);
    boolean existsByCourseClassIdAndRoomIdAndDateAndStartTietAndEndTiet(UUID courseClassId, UUID roomId, LocalDate date, Integer startTiet, Integer endTiet);
    boolean existsByRoomId(UUID roomId);
}
