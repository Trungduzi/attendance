package com.aface.attendance.service;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.Map;
import java.util.UUID;

import static org.mockito.Mockito.*;

class AttendanceEventPublisherTest {
    final SimpMessagingTemplate messaging = mock(SimpMessagingTemplate.class);
    final AttendanceEventPublisher publisher = new AttendanceEventPublisher(messaging);
    @BeforeEach void begin() { TransactionSynchronizationManager.initSynchronization(); }
    @AfterEach void end() { TransactionSynchronizationManager.clearSynchronization(); }

    @Test void publishesOnlyAfterSuccessfulCommit() {
        var id = UUID.randomUUID();
        var payload = Map.<String, Object>of("type", "attendance:new");
        publisher.afterCommit(id, payload);
        verifyNoInteractions(messaging);
        TransactionSynchronizationManager.getSynchronizations().forEach(TransactionSynchronization::afterCommit);
        verify(messaging).convertAndSend("/topic/session/" + id, payload);
    }

    @Test void rolledBackRecordsAreNeverAnnounced() {
        publisher.afterCommit(UUID.randomUUID(), Map.of("type", "attendance:new"));
        TransactionSynchronizationManager.getSynchronizations().forEach(s -> s.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK));
        verifyNoInteractions(messaging);
    }
}
