package com.aface.attendance.service;

import com.aface.attendance.entity.LessonTimeSlot;
import com.aface.attendance.entity.Schedule;
import com.aface.attendance.repository.LessonTimeSlotRepository;
import com.aface.attendance.repository.ScheduleRepository;
import org.junit.jupiter.api.Test;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class LessonTimeSlotServiceTest {
    private final LessonTimeSlotRepository slots = mock(LessonTimeSlotRepository.class);
    private final ScheduleRepository schedules = mock(ScheduleRepository.class);
    private final LessonTimeSlotService service = new LessonTimeSlotService(slots, schedules);
    private LessonTimeSlotService.SlotInput slot(int start, int end, String from, String to) {
        return new LessonTimeSlotService.SlotInput(start, end, LocalTime.parse(from), LocalTime.parse(to));
    }

    @Test void syncsExistingSchedulesOnlyWhenBothPeriodsMatch() {
        var exact = Schedule.builder().id(UUID.randomUUID()).startTiet(1).endTiet(3).build();
        var partial = Schedule.builder().id(UUID.randomUUID()).startTiet(1).endTiet(2).build();
        when(schedules.findAll()).thenReturn(List.of(exact, partial));
        var result = service.save(List.of(slot(1, 3, "07:00", "09:25")));
        assertEquals(1, result.get("updatedSchedules"));
        assertEquals(LocalTime.parse("07:00"), exact.getStartTime());
        assertEquals(LocalTime.parse("09:25"), exact.getEndTime());
        assertNull(partial.getStartTime());
        verify(schedules).save(exact);
        verify(schedules, never()).save(partial);
    }

    @Test void rejectsConflictingPeriodsBeforeChangingSchedules() {
        when(slots.findAll()).thenReturn(List.of(LessonTimeSlot.builder().startTiet(1).endTiet(3).startTime(LocalTime.parse("07:00")).endTime(LocalTime.parse("09:25")).build()));
        assertThrows(IllegalArgumentException.class, () -> service.save(List.of(slot(3, 6, "09:35", "12:00"))));
        verify(slots, never()).saveAll(any());
        verifyNoInteractions(schedules);
    }

    @Test void updatingExistingSlotReplacesHours() {
        when(slots.findAll()).thenReturn(List.of(LessonTimeSlot.builder().startTiet(1).endTiet(3).startTime(LocalTime.parse("07:00")).endTime(LocalTime.parse("09:25")).build()));
        var existing = Schedule.builder().id(UUID.randomUUID()).startTiet(1).endTiet(3).startTime(LocalTime.parse("07:00")).endTime(LocalTime.parse("09:25")).build();
        when(schedules.findAll()).thenReturn(List.of(existing));
        service.save(List.of(slot(1, 3, "07:10", "09:30")));
        assertEquals(LocalTime.parse("07:10"), existing.getStartTime());
        assertEquals(LocalTime.parse("09:30"), existing.getEndTime());
    }
}
