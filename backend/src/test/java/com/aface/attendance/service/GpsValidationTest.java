package com.aface.attendance.service;

import com.aface.attendance.entity.Room;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class GpsValidationTest {
    private final GpsService service = new GpsService();

    @Test void malformedCoordinatesAreRejectedEvenWithoutGeofence() {
        for (double invalid : new double[]{Double.NaN, Double.POSITIVE_INFINITY, Double.NEGATIVE_INFINITY, 91, -91})
            assertThrows(IllegalArgumentException.class, () -> service.validate(invalid, 106.0, null, false));
        for (double invalid : new double[]{Double.NaN, Double.POSITIVE_INFINITY, 181, -181})
            assertThrows(IllegalArgumentException.class, () -> service.validate(10.0, invalid, Room.builder().build(), false));
        assertThrows(IllegalArgumentException.class, () -> service.validate(null, 106.0, null, false));
    }

    @Test void validCoordinatesStillHonorGeofenceAndMockFlag() {
        assertTrue(service.validate(10.0, 106.0, null, false).isInside());
        var room = Room.builder().lat(10.0).lng(106.0).radiusM(100).build();
        assertTrue(service.validate(10.0, 106.0, room, false).isInside());
        assertThrows(IllegalArgumentException.class, () -> service.validate(11.0, 106.0, room, false));
        assertThrows(IllegalArgumentException.class, () -> service.validate(10.0, 106.0, room, true));
    }
}
