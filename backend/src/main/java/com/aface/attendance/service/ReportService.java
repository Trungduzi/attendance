package com.aface.attendance.service;

import com.aface.attendance.entity.AttendanceRecord;
import com.aface.attendance.entity.Student;
import com.aface.attendance.repository.*;
import lombok.RequiredArgsConstructor;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ReportService {
    private final AttendanceRecordRepository recordRepo;
    private final AttendanceImageRepository imageRepo;
    private final AttendanceSessionRepository sessionRepo;
    private final StudentRepository studentRepo;
    private final ScheduleRepository scheduleRepo;
    private final RoomRepository roomRepo;
    private final EnrollmentRepository enrollmentRepo;
    private final CourseClassRepository classRepo;
    private final CourseRepository courseRepo;
    private final TeacherAccessService access;

    public List<Map<String, Object>> getRecords(UUID sessionId) {
        var session = sessionRepo.findById(sessionId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phiên điểm danh"));
        access.requireClass(session.getCourseClassId());
        var records = recordRepo.findBySessionId(sessionId).stream()
                .collect(Collectors.toMap(AttendanceRecord::getStudentId, r -> r));
        var recordIds = records.values().stream().map(AttendanceRecord::getId).toList();
        var imageIds = recordIds.isEmpty() ? Set.<UUID>of() : new HashSet<>(imageRepo.findExistingIds(recordIds));
        var studentIds = new HashSet<>(records.keySet());
        // Closed reports use the saved roster, so later enrollment changes cannot rewrite history.
        if ("OPEN".equals(session.getStatus()) && !session.isRosterFrozen()) {
            enrollmentRepo.findByCourseClassId(session.getCourseClassId()).forEach(e -> studentIds.add(e.getStudentId()));
        }
        var students = studentRepo.findAllById(studentIds).stream().collect(Collectors.toMap(Student::getId, s -> s));
        var schedule = scheduleRepo.findById(session.getScheduleId()).orElse(null);
        var room = schedule == null || schedule.getRoomId() == null ? null : roomRepo.findById(schedule.getRoomId()).orElse(null);
        List<Map<String, Object>> result = new ArrayList<>();
        for (var studentId : studentIds) {
            var r = records.get(studentId);
            var student = students.get(studentId);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("recordId", r == null ? null : r.getId());
            row.put("hasAttendanceImage", r != null && imageIds.contains(r.getId()));
            row.put("sessionId", sessionId);
            row.put("studentId", studentId);
            row.put("mssv", student == null ? "" : student.getMssv());
            row.put("name", student == null ? "Không tìm thấy hồ sơ" : student.getName());
            row.put("className", student == null ? "" : student.getClassName());
            row.put("status", r == null || ("OPEN".equals(session.getStatus()) && "ABSENT".equals(r.getStatus()) && !Boolean.TRUE.equals(r.getManualOverride())) ? "PENDING" : r.getStatus());
            row.put("manualOverride", r != null && Boolean.TRUE.equals(r.getManualOverride()));
            row.put("manualReason", r == null ? null : r.getManualReason());
            row.put("manualUpdatedAt", r == null ? null : r.getManualUpdatedAt());
            row.put("lat", r == null ? null : r.getLat());
            row.put("lng", r == null ? null : r.getLng());
            row.put("distanceM", r == null ? null : r.getDistanceM());
            row.put("faceConfidence", r == null ? null : r.getFaceConfidence());
            row.put("livenessPassed", r == null ? null : r.getLivenessPassed());
            row.put("roomName", room == null ? null : room.getName());
            row.put("createdAt", r == null ? null : r.getCheckedInAt());
            row.put("deviceInfo", r == null ? null : r.getDeviceInfo());
            result.add(row);
        }
        result.sort(Comparator.comparing(row -> Objects.toString(row.get("mssv"), "")));
        return result;
    }

    public byte[] exportExcel(UUID sessionId) {
        var records = getRecords(sessionId);
        var session = sessionRepo.findById(sessionId).orElseThrow();
        var schedule = scheduleRepo.findById(session.getScheduleId()).orElseThrow();
        var courseClass = classRepo.findById(session.getCourseClassId()).orElseThrow();
        var course = courseRepo.findById(courseClass.getCourseId()).orElse(null);
        var timeFormat = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss").withZone(ZoneId.of("Asia/Ho_Chi_Minh"));
        try (Workbook wb = new XSSFWorkbook()) {
            Sheet sheet = wb.createSheet("Diem danh");
            sheet.createRow(0).createCell(0).setCellValue("Môn học: " + (course == null ? "" : course.getName()) + " | Lớp: " + courseClass.getCode());
            sheet.createRow(1).createCell(0).setCellValue("Ngày học: " + schedule.getDate() + " | Tiết: " + schedule.getStartTiet() + "–" + schedule.getEndTiet());
            sheet.createRow(2).createCell(0).setCellValue("Trạng thái: " + ("CLOSED".equals(session.getStatus()) ? "Đã kết thúc" : "Đang điểm danh (kết quả tạm thời)"));
            sheet.createRow(3).createCell(0).setCellValue("Mã phiên: " + sessionId);
            CellStyle headerStyle = wb.createCellStyle();
            Font font = wb.createFont();
            font.setBold(true);
            headerStyle.setFont(font);
            headerStyle.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            String[] headers = {"MSSV", "Họ tên", "Lớp", "Trạng thái", "Phòng", "Khoảng cách (m)", "Độ khớp khuôn mặt", "Kiểm tra người thật", "Vĩ độ", "Kinh độ", "Giờ điểm danh (VN)", "Thiết bị", "Điều chỉnh bởi giảng viên", "Lý do điều chỉnh", "Giờ điều chỉnh (VN)"};
            Row header = sheet.createRow(5);
            for (int i = 0; i < headers.length; i++) {
                var cell = header.createCell(i);
                cell.setCellValue(headers[i]);
                cell.setCellStyle(headerStyle);
            }
            int rowIndex = 6;
            for (var r : records) {
                Row row = sheet.createRow(rowIndex++);
                row.createCell(0).setCellValue(Objects.toString(r.get("mssv"), ""));
                row.createCell(1).setCellValue(Objects.toString(r.get("name"), ""));
                row.createCell(2).setCellValue(Objects.toString(r.get("className"), ""));
                row.createCell(3).setCellValue(statusLabel(Objects.toString(r.get("status"), "")));
                row.createCell(4).setCellValue(Objects.toString(r.get("roomName"), ""));
                setNumber(row.createCell(5), r.get("distanceM"));
                setNumber(row.createCell(6), r.get("faceConfidence"));
                row.createCell(7).setCellValue(r.get("livenessPassed") == null ? "Chưa kiểm tra" : Boolean.TRUE.equals(r.get("livenessPassed")) ? "Đạt" : "Không đạt");
                setNumber(row.createCell(8), r.get("lat"));
                setNumber(row.createCell(9), r.get("lng"));
                row.createCell(10).setCellValue(r.get("createdAt") instanceof java.time.Instant time ? timeFormat.format(time) : "");
                row.createCell(11).setCellValue(Objects.toString(r.get("deviceInfo"), ""));
                row.createCell(12).setCellValue(Boolean.TRUE.equals(r.get("manualOverride")) ? "Có" : "");
                row.createCell(13).setCellValue(Objects.toString(r.get("manualReason"), ""));
                row.createCell(14).setCellValue(r.get("manualUpdatedAt") instanceof java.time.Instant adjusted ? timeFormat.format(adjusted) : "");
            }
            for (int i = 0; i < headers.length; i++) {
                sheet.autoSizeColumn(i);
                sheet.setColumnWidth(i, Math.min(sheet.getColumnWidth(i), 60 * 256));
            }
            sheet.createFreezePane(0, 6);
            sheet.setAutoFilter(new org.apache.poi.ss.util.CellRangeAddress(5, Math.max(5, rowIndex - 1), 0, headers.length - 1));
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            wb.write(output);
            return output.toByteArray();
        } catch (java.io.IOException e) {
            throw new IllegalArgumentException("Không thể xuất Excel, vui lòng thử lại", e);
        }
    }

    private void setNumber(Cell cell, Object value) {
        if (value instanceof Number number) cell.setCellValue(number.doubleValue());
        // Missing measurements stay blank, never a fabricated zero.
    }

    private String statusLabel(String status) {
        return switch (status) {
            case "PRESENT" -> "Có mặt";
            case "LATE" -> "Đi muộn";
            case "ABSENT" -> "Vắng";
            case "PENDING" -> "Chưa điểm danh";
            case "RETRY" -> "Điểm danh lại";
            default -> status;
        };
    }
}
