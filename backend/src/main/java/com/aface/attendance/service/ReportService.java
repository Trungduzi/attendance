package com.aface.attendance.service;

import com.aface.attendance.entity.AttendanceRecord;
import com.aface.attendance.entity.Room;
import com.aface.attendance.entity.Schedule;
import com.aface.attendance.repository.AttendanceRecordRepository;
import com.aface.attendance.repository.AttendanceSessionRepository;
import com.aface.attendance.repository.RoomRepository;
import com.aface.attendance.repository.ScheduleRepository;
import com.aface.attendance.repository.StudentRepository;
import lombok.RequiredArgsConstructor;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.util.*;

@Service
@RequiredArgsConstructor
public class ReportService {

    private final AttendanceRecordRepository recordRepo;
    private final AttendanceSessionRepository sessionRepo;
    private final StudentRepository studentRepo;
    private final ScheduleRepository scheduleRepo;
    private final RoomRepository roomRepo;

    public List<Map<String, Object>> getRecords(UUID sessionId) {
        var session = sessionRepo.findById(sessionId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phiên"));
        var records = recordRepo.findBySessionId(sessionId);
        // enrich with student + room
        Schedule schedule = scheduleRepo.findById(session.getScheduleId()).orElse(null);
        Room room = null;
        if (schedule != null && schedule.getRoomId() != null) room = roomRepo.findById(schedule.getRoomId()).orElse(null);
        String roomName = room != null ? room.getName() : "-";
        List<Map<String, Object>> out = new ArrayList<>();
        for (var r : records) {
            var student = studentRepo.findById(r.getStudentId()).orElse(null);
            Map<String, Object> m = new HashMap<>();
            m.put("recordId", r.getId().toString());
            m.put("sessionId", sessionId.toString());
            m.put("studentId", r.getStudentId().toString());
            m.put("mssv", student != null ? student.getMssv() : "");
            m.put("name", student != null ? student.getName() : "");
            m.put("className", student != null ? student.getClassName() : "");
            m.put("status", r.getStatus());
            m.put("lat", r.getLat());
            m.put("lng", r.getLng());
            m.put("distanceM", r.getDistanceM());
            m.put("faceConfidence", r.getFaceConfidence());
            m.put("livenessPassed", r.getLivenessPassed());
            m.put("roomName", roomName);
            m.put("createdAt", r.getCreatedAt() != null ? r.getCreatedAt().toString() : "");
            m.put("deviceInfo", r.getDeviceInfo());
            out.add(m);
        }
        return out;
    }

    public byte[] exportExcel(UUID sessionId) {
        var records = getRecords(sessionId);
        var session = sessionRepo.findById(sessionId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phiên"));
        try (Workbook wb = new XSSFWorkbook()) {
            Sheet sheet = wb.createSheet("Attendance");
            // header style
            CellStyle headerStyle = wb.createCellStyle();
            Font f = wb.createFont(); f.setBold(true); headerStyle.setFont(f);
            headerStyle.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            String[] headers = {"MSSV","Họ tên","Lớp","Trạng thái","Phòng","Khoảng cách (m)","Face confidence","Liveness","Lat","Lng","Thời gian","Device"};
            Row header = sheet.createRow(0);
            for (int i=0;i<headers.length;i++) {
                Cell c = header.createCell(i); c.setCellValue(headers[i]); c.setCellStyle(headerStyle);
            }
            int rowIdx = 1;
            for (var r : records) {
                Row row = sheet.createRow(rowIdx++);
                row.createCell(0).setCellValue(Objects.toString(r.get("mssv"),""));
                row.createCell(1).setCellValue(Objects.toString(r.get("name"),""));
                row.createCell(2).setCellValue(Objects.toString(r.get("className"),""));
                row.createCell(3).setCellValue(Objects.toString(r.get("status"),""));
                row.createCell(4).setCellValue(Objects.toString(r.get("roomName"),""));
                Object dm = r.get("distanceM");
                row.createCell(5).setCellValue(dm instanceof Number n ? n.doubleValue() : 0);
                Object fc = r.get("faceConfidence");
                row.createCell(6).setCellValue(fc instanceof Number n ? n.doubleValue() : 0);
                Object lp = r.get("livenessPassed");
                row.createCell(7).setCellValue(lp != null ? lp.toString() : "");
                Object lat = r.get("lat");
                row.createCell(8).setCellValue(lat instanceof Number n ? n.doubleValue() : 0);
                Object lng = r.get("lng");
                row.createCell(9).setCellValue(lng instanceof Number n ? n.doubleValue() : 0);
                row.createCell(10).setCellValue(Objects.toString(r.get("createdAt"),""));
                row.createCell(11).setCellValue(Objects.toString(r.get("deviceInfo"),"").substring(0, Math.min(50, Objects.toString(r.get("deviceInfo"),"").length())));
            }
            for (int i=0;i<headers.length;i++) sheet.autoSizeColumn(i);
            sheet.createFreezePane(0,1);
            wb.setSheetName(0, "Session " + sessionId.toString().substring(0,8));
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            wb.write(bos);
            return bos.toByteArray();
        } catch (Exception e) {
            throw new IllegalArgumentException("Lỗi xuất Excel: " + e.getMessage());
        }
    }
}
