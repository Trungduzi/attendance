package com.aface.attendance.service;

import com.aface.attendance.entity.Room;
import com.aface.attendance.util.HaversineUtil;
import org.springframework.stereotype.Service;

@Service
public class GpsService {

    public static class GpsValidationResult {
        private final double distanceM;
        private final boolean inside;
        public GpsValidationResult(double distanceM, boolean inside) {
            this.distanceM = distanceM; this.inside = inside;
        }
        public double getDistanceM() { return distanceM; }
        public boolean isInside() { return inside; }
    }

    /**
     * Validate GPS against room geofence.
     * @return distance and inside flag
     * @throws IllegalArgumentException if outside or mock
     */
    public GpsValidationResult validate(Double lat, Double lng, Room room, Boolean isMockLocation) {
        if (Boolean.TRUE.equals(isMockLocation)) {
            throw new IllegalArgumentException("Phát hiện vị trí giả mạo (mock location), không thể điểm danh");
        }
        if (lat == null || lng == null) {
            throw new IllegalArgumentException("Vui lòng bật GPS và cho phép truy cập vị trí");
        }
        if (!Double.isFinite(lat) || !Double.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
            throw new IllegalArgumentException("Tọa độ GPS không hợp lệ. Vui lòng lấy lại vị trí.");
        }
        if (room == null) {
            // no room bound -> no geofencing, treat as passed with 0 distance
            return new GpsValidationResult(0, true);
        }
        if (room.getLat() == null || room.getLng() == null) {
            // room chưa cấu hình GPS -> bỏ qua kiểm tra, coi như inside để không block cũ
            // nhưng trả distance 0 để FE biết
            return new GpsValidationResult(0, true);
        }
        int radius = room.getRadiusM() != null ? room.getRadiusM() : 100;
        // clamp radius 50-200 per spec, but allow broader for admin config
        if (radius < 10) radius = 10;
        if (radius > 1000) radius = 1000;
        double distance = HaversineUtil.distanceMeters(lat, lng, room.getLat(), room.getLng());
        boolean inside = distance <= radius;
        if (!inside) {
            throw new IllegalArgumentException(
                String.format("Bạn ở ngoài khu vực cho phép (cách %.0fm, cho phép %dm)", distance, radius));
        }
        return new GpsValidationResult(distance, true);
    }

    public double distanceMeters(double lat1, double lng1, double lat2, double lng2) {
        return HaversineUtil.distanceMeters(lat1, lng1, lat2, lng2);
    }
}
