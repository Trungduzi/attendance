package com.aface.attendance.service;

import com.aface.attendance.entity.LessonTimeSlot;
import com.aface.attendance.repository.AttendanceSessionRepository;
import com.aface.attendance.repository.LessonTimeSlotRepository;
import com.aface.attendance.repository.ScheduleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.time.LocalTime;
import java.util.*;

@Service
@RequiredArgsConstructor
public class LessonTimeSlotService {
    private final LessonTimeSlotRepository slots;
    private final ScheduleRepository schedules;
    private final AttendanceSessionRepository sessions;

    public record SlotInput(Integer startTiet, Integer endTiet, LocalTime startTime, LocalTime endTime) {}

    @Transactional(readOnly = true)
    public List<LessonTimeSlot> list() {
        return slots.findAll().stream().sorted(Comparator.comparing(LessonTimeSlot::getStartTiet)).toList();
    }

    @Transactional
    public Map<String, Integer> save(List<SlotInput> rows) {
        if (rows == null || rows.isEmpty()) throw new IllegalArgumentException("File không có khung giờ để nhập");
        var merged = new HashMap<LessonTimeSlot.Key, LessonTimeSlot>();
        for (var slot : slots.findAll()) merged.put(new LessonTimeSlot.Key(slot.getStartTiet(), slot.getEndTiet()), slot);
        var seen = new HashSet<LessonTimeSlot.Key>();
        for (var row : rows) {
            if (row == null || row.startTiet() == null || row.endTiet() == null || row.startTime() == null || row.endTime() == null
                    || row.startTiet() < 1 || row.endTiet() < row.startTiet() || !row.endTime().isAfter(row.startTime()))
                throw new IllegalArgumentException("Tiết và giờ bắt đầu, kết thúc không hợp lệ");
            var key = new LessonTimeSlot.Key(row.startTiet(), row.endTiet());
            if (!seen.add(key)) throw new IllegalArgumentException("File có ca trùng tiết " + row.startTiet() + "–" + row.endTiet());
            merged.put(key, LessonTimeSlot.builder().startTiet(row.startTiet()).endTiet(row.endTiet()).startTime(row.startTime()).endTime(row.endTime()).build());
        }
        var ordered = merged.values().stream().sorted(Comparator.comparing(LessonTimeSlot::getStartTiet)).toList();
        for (int i = 1; i < ordered.size(); i++) {
            var prev = ordered.get(i - 1); var current = ordered.get(i);
            if (current.getStartTiet() <= prev.getEndTiet() || current.getStartTime().isBefore(prev.getEndTime()))
                throw new IllegalArgumentException("Các ca không được trùng tiết hoặc chồng lấn thời gian");
        }
        // Validate against all slots, but only synchronize the pairs submitted in this request.
        slots.saveAll(seen.stream().map(merged::get).toList());
        var deadlines = new HashMap<UUID, Instant>();
        int updated = 0;
        for (var schedule : schedules.findAll()) {
            var key = new LessonTimeSlot.Key(schedule.getStartTiet(), schedule.getEndTiet());
            if (!seen.contains(key)) continue;
            var slot = merged.get(key);
            boolean endChanged = !Objects.equals(schedule.getEndTime(), slot.getEndTime());
            if (endChanged || !Objects.equals(schedule.getStartTime(), slot.getStartTime())) {
                schedule.setStartTime(slot.getStartTime()); schedule.setEndTime(slot.getEndTime());
                schedules.save(schedule); updated++;
                if (endChanged && AttendanceDate.isToday(schedule))
                    deadlines.put(schedule.getId(), AttendancePolicyService.end(schedule));
            }
        }
        if (!deadlines.isEmpty()) {
            var open = sessions.findByScheduleIdInAndStatus(deadlines.keySet(), "OPEN");
            var now = Instant.now();
            for (var session : open) {
                // Do not revive expired sessions or extend an explicit reopening.
                if (session.getReopenCount() == 0 && (session.getAutoCloseAt() == null || session.getAutoCloseAt().isAfter(now)))
                    session.setAutoCloseAt(deadlines.get(session.getScheduleId()));
            }
        }
        return Map.of("slots", rows.size(), "updatedSchedules", updated);
    }

    public Optional<LessonTimeSlot> find(Integer start, Integer end) {
        return start == null || end == null ? Optional.empty() : slots.findById(new LessonTimeSlot.Key(start, end));
    }
}
