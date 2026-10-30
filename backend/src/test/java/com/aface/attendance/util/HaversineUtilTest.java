package com.aface.attendance.util;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class HaversineUtilTest {

    @Test
    void hanoiToHcmApprox1716km() {
        // Hanoi 21.028511,105.804817 ; HCM 10.823099,106.629662 haversine ~1138km (đường chim bay), 1716km là đường bộ trong spec
        double d = HaversineUtil.distanceMeters(21.028511, 105.804817, 10.823099, 106.629662);
        double km = d / 1000.0;
        System.out.println("Hanoi-HCM: " + km + " km, " + d + " m");
        assertTrue(km > 1100 && km < 1200, "expected ~1138km haversine got " + km);
    }

    @Test
    void samePointZero() {
        double d = HaversineUtil.distanceMeters(21.0, 105.0, 21.0, 105.0);
        assertEquals(0, d, 0.001);
    }

    @Test
    void smallDistanceWithinRadius() {
        // 100m apart approx 0.0009 deg lat ~100m
        double d = HaversineUtil.distanceMeters(21.028511, 105.804817, 21.029411, 105.804817);
        assertTrue(d > 80 && d < 120, "expected ~100m got " + d);
    }
}
