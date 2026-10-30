package com.aface.attendance.service;

import com.aface.attendance.dto.request.RoomImportConfirmRequest;
import com.aface.attendance.dto.response.RoomImportPreviewResponse;
import com.aface.attendance.entity.Room;
import com.aface.attendance.repository.RoomRepository;
import lombok.RequiredArgsConstructor;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.InputStream;
import java.util.*;

@Service
@RequiredArgsConstructor
public class RoomImportService {

    private final RoomRepository roomRepo;

    public RoomImportPreviewResponse preview(MultipartFile file) {
        try (InputStream is = file.getInputStream(); Workbook wb = new XSSFWorkbook(is)) {
            Sheet sheet = wb.getSheetAt(0);
            List<RoomImportPreviewResponse.RowPreview> previews = new ArrayList<>();
            int total = 0;
            for (int i = 1; i <= sheet.getLastRowNum(); i++) {
                Row row = sheet.getRow(i);
                if (row == null || isEmptyRow(row)) continue;
                total++;

                String name = getCellString(row.getCell(0));
                String latStr = getCellString(row.getCell(1));
                String lngStr = getCellString(row.getCell(2));
                String radiusStr = getCellString(row.getCell(3));
                Double lat = parseDouble(latStr);
                Double lng = parseDouble(lngStr);
                Integer radius = parseInteger(radiusStr);
                if (radius == null) radius = 100;

                List<String> errors = new ArrayList<>();
                if (name.isBlank()) errors.add("Thiếu Tên phòng");
                if (!latStr.isBlank() && lat == null) errors.add("Lat không hợp lệ");
                if (!lngStr.isBlank() && lng == null) errors.add("Lng không hợp lệ");
                if (latStr.isBlank() != lngStr.isBlank()) errors.add("Lat và Lng phải cùng có hoặc cùng trống");
                if (lat != null && (lat < -90 || lat > 90)) errors.add("Lat phải từ -90 đến 90");
                if (lng != null && (lng < -180 || lng > 180)) errors.add("Lng phải từ -180 đến 180");
                if (!radiusStr.isBlank() && radius == null) errors.add("Bán kính không hợp lệ");
                if (radius < 10 || radius > 1000) errors.add("Bán kính 10-1000m");

                String mapping = name.isBlank() ? "-" : (roomRepo.findByName(name).isPresent() ? "Cập nhật" : "Tạo mới");
                previews.add(RoomImportPreviewResponse.RowPreview.builder()
                        .rowNum(i + 1)
                        .name(name)
                        .lat(lat)
                        .lng(lng)
                        .radiusM(radius)
                        .mapping(mapping)
                        .errors(errors)
                        .valid(errors.isEmpty())
                        .build());
            }
            int valid = (int) previews.stream().filter(RoomImportPreviewResponse.RowPreview::isValid).count();
            return RoomImportPreviewResponse.builder()
                    .totalRows(total)
                    .validRows(valid)
                    .errorRows(total - valid)
                    .preview(previews)
                    .build();
        } catch (Exception e) {
            throw new IllegalArgumentException("Không đọc được file Excel: " + e.getMessage(), e);
        }
    }

    @Transactional
    public Map<String, Object> confirm(RoomImportConfirmRequest req) {
        if (req.getRows() == null || req.getRows().isEmpty()) {
            throw new IllegalArgumentException("Không có dòng hợp lệ để import");
        }
        int created = 0, updated = 0;
        for (var row : req.getRows()) {
            String name = row.getName() != null ? row.getName().trim() : "";
            if (name.isBlank()) throw new IllegalArgumentException("Tên phòng không được trống");
            Double lat = row.getLat();
            Double lng = row.getLng();
            if ((lat == null) != (lng == null)) throw new IllegalArgumentException("Phòng " + name + ": Lat và Lng phải cùng có hoặc cùng trống");
            if (lat != null && (lat < -90 || lat > 90)) throw new IllegalArgumentException("Phòng " + name + ": Lat phải từ -90 đến 90");
            if (lng != null && (lng < -180 || lng > 180)) throw new IllegalArgumentException("Phòng " + name + ": Lng phải từ -180 đến 180");
            int radius = row.getRadiusM() != null ? row.getRadiusM() : 100;
            if (radius < 10 || radius > 1000) throw new IllegalArgumentException("Phòng " + name + ": Bán kính 10-1000m");

            Room room = roomRepo.findByName(name).orElse(null);
            if (room == null) {
                room = Room.builder()
                        .id(UUID.randomUUID())
                        .name(name)
                        .lat(lat)
                        .lng(lng)
                        .radiusM(radius)
                        .build();
                created++;
            } else {
                room.setLat(lat);
                room.setLng(lng);
                room.setRadiusM(radius);
                updated++;
            }
            roomRepo.save(room);
        }
        return Map.of("created", created, "updated", updated, "total", created + updated);
    }

    private boolean isEmptyRow(Row row) {
        for (int c = 0; c < 4; c++) {
            Cell cell = row.getCell(c);
            if (cell != null && !getCellString(cell).isBlank()) return false;
        }
        return true;
    }

    private String getCellString(Cell cell) {
        if (cell == null) return "";
        try {
            return new DataFormatter().formatCellValue(cell).trim();
        } catch (Exception e) {
            return "";
        }
    }

    private Double parseDouble(String s) {
        if (s == null || s.isBlank()) return null;
        try {
            return Double.parseDouble(s.trim().replace(',', '.'));
        } catch (Exception e) {
            return null;
        }
    }

    private Integer parseInteger(String s) {
        if (s == null || s.isBlank()) return null;
        try {
            return (int) Math.round(Double.parseDouble(s.trim().replace(',', '.')));
        } catch (Exception e) {
            return null;
        }
    }
}
