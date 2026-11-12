package com.aface.attendance.util;

import org.junit.jupiter.api.Test;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;

class QrTokenUtilTest {
    @Test void consecutiveRefreshesGenerateDifferentValidTokens() {
        var qr = new QrTokenUtil("0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF", 30);
        var sessionId = UUID.randomUUID();
        var first = qr.generate(sessionId);
        var second = qr.generate(sessionId);
        assertNotEquals(first, second);
        assertEquals(sessionId, qr.validateAndGetSessionId(first));
        assertEquals(sessionId, qr.validateAndGetSessionId(second));
    }
}
