package com.aface.attendance.controller;

import com.aface.attendance.dto.request.RoomUpdateRequest;
import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.dto.response.RoomResponse;
import com.aface.attendance.entity.Room;
import com.aface.attendance.repository.RoomRepository;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class RoomController {

    private final RoomRepository roomRepo;

    private RoomResponse toRes(Room r) {
        return RoomResponse.builder().id(r.getId()).name(r.getName()).lat(r.getLat()).lng(r.getLng()).radiusM(r.getRadiusM()).build();
    }

    // Student: fetch allowed area (all rooms with GPS) - authenticated
    @GetMapping("/api/rooms")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<List<RoomResponse>>> listForStudent() {
        var list = roomRepo.findAll().stream().map(this::toRes).toList();
        return ResponseEntity.ok(ApiResponse.success(list, "OK"));
    }

    @GetMapping("/api/rooms/{id}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<RoomResponse>> getOne(@PathVariable UUID id) {
        var r = roomRepo.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phòng"));
        return ResponseEntity.ok(ApiResponse.success(toRes(r), "OK"));
    }

    // Admin: CRUD
    @GetMapping("/api/admin/rooms")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<List<RoomResponse>>> listForAdmin() {
        var list = roomRepo.findAll().stream().map(this::toRes).toList();
        return ResponseEntity.ok(ApiResponse.success(list, "OK"));
    }

    @PostMapping("/api/admin/rooms")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<RoomResponse>> create(@RequestBody @Valid RoomUpdateRequest req) {
        if (req.getName() == null || req.getName().isBlank()) throw new IllegalArgumentException("Tên phòng không được trống");
        if (roomRepo.findByName(req.getName()).isPresent()) throw new IllegalArgumentException("Phòng đã tồn tại");
        Room r = Room.builder().id(UUID.randomUUID()).name(req.getName().trim()).lat(req.getLat()).lng(req.getLng()).radiusM(req.getRadiusM() != null ? req.getRadiusM() : 100).createdAt(Instant.now()).build();
        roomRepo.save(r);
        return ResponseEntity.ok(ApiResponse.success(toRes(r), "Tạo phòng thành công"));
    }

    @PutMapping("/api/admin/rooms/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<RoomResponse>> update(@PathVariable UUID id, @RequestBody @Valid RoomUpdateRequest req) {
        var r = roomRepo.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phòng"));
        if (req.getName() != null && !req.getName().isBlank()) {
            String n = req.getName().trim();
            if (!n.equals(r.getName()) && roomRepo.findByName(n).isPresent()) throw new IllegalArgumentException("Tên phòng đã tồn tại");
            r.setName(n);
        }
        if (req.getLat() != null) r.setLat(req.getLat());
        if (req.getLng() != null) r.setLng(req.getLng());
        if (req.getRadiusM() != null) r.setRadiusM(req.getRadiusM());
        roomRepo.save(r);
        return ResponseEntity.ok(ApiResponse.success(toRes(r), "Cập nhật phòng thành công"));
    }

    @DeleteMapping("/api/admin/rooms/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        var r = roomRepo.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phòng"));
        roomRepo.delete(r);
        return ResponseEntity.ok(ApiResponse.success(null, "Xóa phòng thành công"));
    }
}
