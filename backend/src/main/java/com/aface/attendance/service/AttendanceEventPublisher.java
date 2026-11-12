package com.aface.attendance.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.Map;
import java.util.UUID;

@Component
@RequiredArgsConstructor
@Slf4j
public class AttendanceEventPublisher {
    private final SimpMessagingTemplate messagingTemplate;

    public void afterCommit(UUID sessionId, Map<String, Object> payload) {
        // Never notify the teacher about attendance that was rolled back.
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                try {
                    messagingTemplate.convertAndSend("/topic/session/" + sessionId, payload);
                } catch (Exception e) {
                    log.warn("Could not publish attendance update for {}", sessionId, e);
                }
            }
        });
    }
}
