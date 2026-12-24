package com.aface.attendance.repository;

import com.aface.attendance.entity.Schedule;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import java.util.List;
import java.util.Set;
import java.time.LocalDate;

public interface ScheduleRepository extends JpaRepository<Schedule, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Schedule s where s.id = :id")
    Optional<Schedule> findByIdForUpdate(@Param("id") UUID id);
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
    boolean existsByCourseClassIdAndRoomIdAndDateAndStartTietAndEndTiet(UUID courseClassId, UUID roomId, LocalDate date, Integer startTiet, Integer endTiet);
    boolean existsByRoomId(UUID roomId);
}
