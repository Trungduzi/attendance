package com.aface.attendance.config;

import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedDeque;

@Component
public class RateLimitConfig {
    // 10 exports per minute per key (IP+session) - sliding window without bucket4j
    private final Map<String, Deque<Instant>> buckets = new ConcurrentHashMap<>();
    private static final int LIMIT = 10;
    private static final long WINDOW_SECONDS = 60;

    public synchronized boolean tryConsume(String key) {
        Deque<Instant> q = buckets.computeIfAbsent(key, k -> new ConcurrentLinkedDeque<>());
        Instant now = Instant.now();
        // evict old
        while (!q.isEmpty() && q.peekFirst().plusSeconds(WINDOW_SECONDS).isBefore(now)) q.pollFirst();
        if (q.size() >= LIMIT) return false;
        q.addLast(now);
        return true;
    }   
}
