package com.aface.attendance.service;

import com.aface.attendance.entity.ImportHistory;
import com.aface.attendance.entity.ImportHistoryDetail;
import com.aface.attendance.entity.Student;
import com.aface.attendance.repository.*;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
public class ImportHistoryService {

    private final ImportHistoryRepository historyRepo;
    private final ImportHistoryDetailRepository detailRepo;
    private final EnrollmentRepository enrollments;
    private final StudentRepository studentRepo;
    private final UserRepository userRepo;
    private final CourseRepository courseRepo;
    private final CourseClassRepository classRepo;
    private final TeacherRepository teacherRepo;
    private final RoomRepository roomRepo;
    private final ScheduleRepository scheduleRepo;
    private final ObjectMapper objectMapper;

    public List<ImportHistory> list(String type) {
        if (type == null || type.isBlank()) return historyRepo.findAllByOrderByCreatedAtDesc();
        return historyRepo.findByTypeOrderByCreatedAtDesc(type.toUpperCase());
    }

    public List<ImportHistoryDetail> details(UUID historyId) {
        return detailRepo.findByHistoryIdOrderByRowNum(historyId);
    }

    @Transactional
    public Map<String, Object> rollback(UUID historyId) {
        ImportHistory h = historyRepo.findById(historyId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch sử import"));
        if ("ROLLED_BACK".equals(h.getStatus())) throw new IllegalArgumentException("Đã rollback rồi");
        List<ImportHistoryDetail> details = detailRepo.findByHistoryIdOrderByRowNum(historyId);
        Set<UUID> importedRooms = new LinkedHashSet<>();
        Set<UUID> importedClasses = new LinkedHashSet<>();
        int reverted = 0;
        // rollback ngược thứ tự
        Collections.reverse(details);
        for (ImportHistoryDetail d : details) {
            if ("CREATED".equals(d.getStatus())) {
                try {
                    String createdIds = d.getCreatedIds();
                    if (createdIds != null && !createdIds.isBlank()) {
                        List<String> ids = parseCreatedIds(createdIds);
                        for (String entry : ids) {
                            String[] parts = entry.split(":", 2);
                            if (parts.length != 2) continue;
                            String type = parts[0], id = parts[1];
                            if (restoreEnrollment(entry)) continue;
                            UUID uuid = UUID.fromString(id);
                            switch (type) {
                                case "student" -> studentRepo.findById(uuid).ifPresent(s -> {
                                    if (s.getUserId() != null) userRepo.deleteById(s.getUserId());
                                    studentRepo.deleteById(uuid);
                                });
                                case "user" -> userRepo.deleteById(uuid);
                                case "studentId" -> studentRepo.findById(uuid).ifPresent(s -> {
                                    if (s.getUserId() != null) userRepo.deleteById(s.getUserId());
                                    studentRepo.deleteById(uuid);
                                });
                                case "userId" -> userRepo.deleteById(uuid);
                                case "schedule" -> scheduleRepo.deleteById(uuid);
                                case "class" -> {
                                    importedClasses.add(uuid);
                                }
                                // Retained class rows still reference their course.
                                case "teacher" -> {
                                    boolean inUse = classRepo.findAll().stream().anyMatch(c -> uuid.equals(c.getTeacherId()));
                                    if (!inUse) teacherRepo.deleteById(uuid);
                                }
                                case "room" -> {
                                    importedRooms.add(uuid);
                                }
                            }
                        }
                    }
                    reverted++;
                } catch (Exception e) {
                    throw new IllegalStateException("Không thể hoàn tác dòng " + d.getRowNum(), e);
                }
            } else if ("UPDATED".equals(d.getStatus())) {
                try {
                    String oldData = d.getOldData();
                    if (oldData != null) {
                        Map<String, String> old = objectMapper.readValue(oldData, new TypeReference<Map<String, String>>() {});
                        String createdIds = d.getCreatedIds();
                        if (createdIds != null) {
                            List<String> ids = parseCreatedIds(createdIds);
                            for (String entry : ids) {
                                if (entry.startsWith("class:")) {
                                    importedClasses.add(UUID.fromString(entry.substring(6)));
                                    continue;
                                }
                                if (restoreEnrollment(entry)) continue;
                                String[] parts = entry.split(":", 2);
                                if (parts.length == 2 && ("studentId".equals(parts[0]) || "student".equals(parts[0]))) {
                                    UUID sid = UUID.fromString(parts[1]);
                                    studentRepo.findById(sid).ifPresent(s -> {
                                        s.setName(old.getOrDefault("name", s.getName()));
                                        s.setClassName(old.getOrDefault("className", s.getClassName()));
                                        s.setCourseYear(old.getOrDefault("courseYear", s.getCourseYear()));
                                        s.setEmail(old.getOrDefault("email", s.getEmail()));
                                        studentRepo.save(s);
                                    });
                                }
                            }
                        }
                    }
                    reverted++;
                } catch (Exception e) { throw new IllegalStateException("Không thể hoàn tác dòng " + d.getRowNum(), e); }
            }
        }
        scheduleRepo.flush();
        for (UUID classId : importedClasses) {
            classRepo.hideUnusedImportedClass(classId);
        }
        for (UUID roomId : importedRooms) {
            if (!scheduleRepo.existsByRoomId(roomId)) roomRepo.deleteById(roomId);
        }
        h.setStatus("ROLLED_BACK");
        h.setRolledBackAt(java.time.Instant.now());
        historyRepo.save(h);
        return Map.of("historyId", historyId.toString(), "reverted", reverted, "status", "ROLLED_BACK");
    }

    private boolean restoreEnrollment(String entry) throws com.fasterxml.jackson.core.JsonProcessingException {
        if (!entry.startsWith("enrollment:")) return false;
        String[] parts = entry.split(":", 4);
        if (parts[3].isEmpty()) {
            enrollments.deleteById(new com.aface.attendance.entity.EnrollmentId(UUID.fromString(parts[1]), UUID.fromString(parts[2])));
        } else {
            enrollments.save(objectMapper.readValue(parts[3], com.aface.attendance.entity.Enrollment.class));
        }
        return true;
    }

    private List<String> parseCreatedIds(String json) {
        if (json == null || json.isBlank()) return List.of();
        json = json.trim();
        try {
            if (json.startsWith("[")) {
                return objectMapper.readValue(json, new TypeReference<List<String>>() {});
            } else if (json.startsWith("{")) {
                Map<String, String> map = objectMapper.readValue(json, new TypeReference<Map<String, String>>() {});
                List<String> list = new ArrayList<>();
                map.forEach((k, v) -> list.add(k + ":" + v));
                return list;
            }
        } catch (Exception ex) { throw new IllegalArgumentException("Lịch sử nhập không hợp lệ", ex); }
        throw new IllegalArgumentException("Lịch sử nhập không hợp lệ");
    }
}
