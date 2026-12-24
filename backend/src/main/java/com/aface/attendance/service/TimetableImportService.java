package com.aface.attendance.service;

import com.aface.attendance.dto.request.TimetableImportConfirmRequest;
import com.aface.attendance.dto.response.TimetableImportPreviewResponse;
import com.aface.attendance.entity.*;
import com.aface.attendance.repository.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.InputStream;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.*;

@Service
@RequiredArgsConstructor
public class TimetableImportService {

    private final CourseRepository courseRepo;
    private final CourseClassRepository classRepo;
    private final TeacherRepository teacherRepo;
    private final RoomRepository roomRepo;
    private final ScheduleRepository scheduleRepo;
    private final ImportHistoryRepository historyRepo;
    private final ImportHistoryDetailRepository detailRepo;
    private final ObjectMapper objectMapper;
    private final LessonTimeSlotService lessonTimeSlots;
    private final UniversityService university;

    @Transactional
    public TimetableImportPreviewResponse preview(MultipartFile file, UUID termId) {
        university.requireTerm(termId);
        try (InputStream is = file.getInputStream(); Workbook wb = new XSSFWorkbook(is)) {
            Sheet sheet = wb.getSheetAt(0);
            Row header = sheet.getRow(0);
            if (header != null
                    && getCellString(header.getCell(0)).toLowerCase(Locale.ROOT).startsWith("phong")
                    && getCellString(header.getCell(1)).toLowerCase(Locale.ROOT).startsWith("lat")) {
                throw new IllegalArgumentException("File này là danh sách phòng/GPS. Vui lòng import tại Admin > Phòng học (Import phòng & GPS).");
            }
            List<TimetableImportPreviewResponse.RowPreview> previews = new ArrayList<>();
            int total = 0;
            for (int i = 1; i <= sheet.getLastRowNum(); i++) {
                Row row = sheet.getRow(i);
                if (row == null || isEmptyRow(row)) continue;
                total++;
                String maHP = getCellString(row.getCell(0));
                String tenHP = getCellString(row.getCell(1));
                String lopHP = getCellString(row.getCell(2));
                String maGV = getCellString(row.getCell(3));
                String ngay = getCellString(row.getCell(4));
                String tietBD = getCellString(row.getCell(5));
                String tietKT = getCellString(row.getCell(6));
                String phong = getCellString(row.getCell(7));

                List<String> errors = new ArrayList<>();
                if (maHP.isBlank()) errors.add("Thiếu Mã HP");
                if (lopHP.isBlank()) errors.add("Thiếu Lớp HP");
                if (maGV.isBlank()) errors.add("Thiếu Mã GV");
                else if (teacherRepo.findByCode(maGV).isEmpty()) errors.add("Mã GV chưa tồn tại; hãy import giảng viên trước");
                if (ngay.isBlank()) errors.add("Thiếu Ngày");
                else if (parseDate(ngay) == null) errors.add("Ngày sai định dạng (yyyy-MM-dd hoặc dd/MM/yyyy)");
                if (!isInt(tietBD) || !isInt(tietKT)
                        || !validPeriods(Integer.parseInt(tietBD.trim()), Integer.parseInt(tietKT.trim())))
                    errors.add("Khoảng tiết không hợp lệ");
                if (phong.isBlank()) errors.add("Thiếu Phòng");

                TimetableImportPreviewResponse.Mapping mapping = TimetableImportPreviewResponse.Mapping.builder().build();
                if (errors.isEmpty()) {
                    mapping.setCourse(courseRepo.findByCode(maHP).isPresent() ? "Đã tồn tại" : "Sẽ tạo mới");
                    mapping.setCourseClass(classRepo.findByCodeAndTermId(lopHP, termId).isPresent() ? "Đã tồn tại trong học kỳ" : "Sẽ tạo mới");
                    mapping.setTeacher(teacherRepo.findByCode(maGV).isPresent() ? "Đã tồn tại" : "Không tìm thấy Mã GV");
                    mapping.setRoom(roomRepo.findByName(phong).isPresent() ? "Đã tồn tại" : "Sẽ tạo mới");
                    mapping.setSchedule("Sẽ tạo lịch học");
                } else {
                    mapping.setCourse("-");
                    mapping.setCourseClass("-");
                    mapping.setTeacher("-");
                    mapping.setRoom("-");
                    mapping.setSchedule("-");
                }

                previews.add(TimetableImportPreviewResponse.RowPreview.builder()
                        .rowNum(i + 1)
                        .maHP(maHP).tenHP(tenHP).lopHP(lopHP).giaoVien(maGV)
                        .ngay(ngay).tietBD(tietBD).tietKT(tietKT).phong(phong)
                        .errors(errors)
                        .mapping(mapping)
                        .valid(errors.isEmpty())
                        .build());
            }
            int valid = (int) previews.stream().filter(TimetableImportPreviewResponse.RowPreview::isValid).count();
            return TimetableImportPreviewResponse.builder().totalRows(total).validRows(valid).errorRows(total - valid).preview(previews).build();
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalArgumentException("Không đọc được file Excel: " + e.getMessage(), e);
        }
    }

    @Transactional
    public Map<String, Object> confirm(TimetableImportConfirmRequest req) {
        return confirm(req, "timetable.xlsx");
    }

    @Transactional
    public Map<String, Object> confirm(TimetableImportConfirmRequest req, String filename) {
        university.requireTerm(req.getTermId());
        UUID historyId = UUID.randomUUID();
        UUID actor = getCurrentUserId();
        ImportHistory history = ImportHistory.builder().id(historyId).type("TIMETABLE").filename(filename).totalRows(req.getRows().size()).createdCount(0).updatedCount(0).errorCount(0).status("COMPLETED").createdBy(actor).createdAt(java.time.Instant.now()).build();
        historyRepo.save(history);

        int createdSchedules = 0;
        List<Map<String, Object>> rowResults = new ArrayList<>();
        List<ImportHistoryDetail> details = new ArrayList<>();
        for (int idx = 0; idx < req.getRows().size(); idx++) {
            var row = req.getRows().get(idx);
            try {
                String maHP = row.getMaHP() != null ? row.getMaHP().trim() : "";
                String tenHP = row.getTenHP() != null ? row.getTenHP().trim() : maHP;
                String lopHP = row.getLopHP().trim();
                String maGV = row.getGiaoVien().trim();
                String phongName = row.getPhong().trim();
                LocalDate date = parseDate(row.getNgay());
                Integer tietBD = isInt(row.getTietBD()) ? Integer.parseInt(row.getTietBD().trim()) : null;
                Integer tietKT = isInt(row.getTietKT()) ? Integer.parseInt(row.getTietKT().trim()) : null;
                if (maHP.isBlank() || lopHP.isBlank() || date == null) throw new IllegalArgumentException("Thiếu trường bắt buộc");
                if (tietBD == null || tietKT == null || !validPeriods(tietBD, tietKT))
                    throw new IllegalArgumentException("Khoảng tiết không hợp lệ");
                university.requireScheduleTerm(req.getTermId(), date);

                String dataJson = objectMapper.writeValueAsString(row);
                // Track created IDs for rollback
                List<String> createdIds = new ArrayList<>();
                Course course = courseRepo.findByCode(maHP).orElse(null);
                boolean wasCourseNew = course == null;
                if (wasCourseNew) { course = courseRepo.save(Course.builder().id(UUID.randomUUID()).code(maHP).name(tenHP.isBlank() ? maHP : tenHP).build()); createdIds.add("course:" + course.getId()); }

                Teacher teacher = teacherRepo.findByCode(maGV)
                        .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy Mã GV: " + maGV + ". Hãy import danh sách giảng viên trước."));

                Room room = roomRepo.findByName(phongName).orElse(null);
                boolean wasRoomNew = room == null;
                if (wasRoomNew) { room = roomRepo.save(Room.builder().id(UUID.randomUUID()).name(phongName).radiusM(100).build()); createdIds.add("room:" + room.getId()); }

                CourseClass cc = classRepo.findByCodeAndTermId(lopHP, req.getTermId()).orElse(null);
                boolean wasClassNew = cc == null;
                if (wasClassNew) { cc = classRepo.save(CourseClass.builder().id(UUID.randomUUID()).code(lopHP).termId(req.getTermId()).courseId(course.getId()).teacherId(teacher.getId()).build()); createdIds.add("class:" + cc.getId()); }
                else {
                    cc = university.requireMutableClass(cc.getId());
                    if (!cc.getCourseId().equals(course.getId())) throw new IllegalArgumentException("Mã lớp đã thuộc một học phần khác trong học kỳ này");
                    university.changeTeacher(cc, teacher.getId());
                }

                boolean exists = scheduleRepo.existsByCourseClassIdAndRoomIdAndDateAndStartTietAndEndTiet(cc.getId(), room.getId(), date, tietBD, tietKT);
                if (!exists) {
                    Schedule sch = Schedule.builder().id(UUID.randomUUID()).courseClassId(cc.getId()).roomId(room.getId()).date(date).startTiet(tietBD).endTiet(tietKT).build();
                    lessonTimeSlots.find(tietBD, tietKT).ifPresent(slot -> { sch.setStartTime(slot.getStartTime()); sch.setEndTime(slot.getEndTime()); });
                    university.checkNewLesson(sch, teacher.getId());
                    scheduleRepo.save(sch);
                    createdIds.add("schedule:" + sch.getId());
                    createdSchedules++;
                }

                String createdIdsJson = objectMapper.writeValueAsString(createdIds);
                details.add(ImportHistoryDetail.builder().historyId(historyId).rowNum(idx+1).data(dataJson).status("CREATED").createdIds(createdIdsJson).build());
                rowResults.add(Map.of("lopHP", lopHP, "status", "ok"));
            } catch (Exception e) {
                rowResults.add(Map.of("lopHP", row.getLopHP() != null ? row.getLopHP() : "?", "status", "fail", "error", e.getMessage()));
                throw new IllegalArgumentException("Lỗi dòng LopHP " + row.getLopHP() + ": " + e.getMessage(), e);
            }
        }
        detailRepo.saveAll(details);
        history.setCreatedCount(createdSchedules);
        history.setUpdatedCount(0);
        historyRepo.save(history);
        return Map.of("historyId", historyId.toString(), "total", req.getRows().size(), "createdSchedules", createdSchedules, "details", rowResults);
    }

    private UUID getCurrentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof User u) return u.getId();
        if (auth != null && auth.getPrincipal() instanceof String s) try { return UUID.fromString(s); } catch(Exception e){ return null; }
        return null;
    }

    private boolean isEmptyRow(Row row) {
        for (int c = 0; c < 8; c++) {
            Cell cell = row.getCell(c);
            if (cell != null && !getCellString(cell).isBlank()) return false;
        }
        return true;
    }

    private String getCellString(Cell cell) {
        if (cell == null) return "";
        try {
            DataFormatter fmt = new DataFormatter();
            return fmt.formatCellValue(cell).trim();
        } catch (Exception e) { return ""; }
    }

    private boolean validPeriods(int start, int end) {
        return start >= 1 && end >= start && end <= 20;
    }

    private boolean isInt(String s) {
        if (s == null || s.isBlank()) return false;
        try { Integer.parseInt(s.trim()); return true; } catch (Exception e) { return false; }
    }

    private LocalDate parseDate(String s) {
        if (s == null || s.isBlank()) return null;
        s = s.trim();
        for (String p : List.of("yyyy-MM-dd", "dd/MM/yyyy", "MM/dd/yyyy", "yyyy/MM/dd")) {
            try { return LocalDate.parse(s, DateTimeFormatter.ofPattern(p)); } catch (DateTimeParseException ignored) {}
        }
        try { return LocalDate.parse(s); } catch (Exception e) { return null; }
    }
}
