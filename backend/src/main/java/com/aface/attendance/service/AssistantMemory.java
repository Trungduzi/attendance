package com.aface.attendance.service;

import com.aface.attendance.entity.User;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.github.benmanes.caffeine.cache.Ticker;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.util.WebUtils;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Component
public class AssistantMemory {
    private static final String COOKIE = "afaceChat";
    private static final int LIMIT = 10;
    private static final Duration TTL = Duration.ofMinutes(30);
    private static final DefaultRedisScript<Long> APPEND = new DefaultRedisScript<>("""
        redis.call('LPUSH', KEYS[1], ARGV[1])
        redis.call('LTRIM', KEYS[1], 0, tonumber(ARGV[2]) - 1)
        return redis.call('EXPIRE', KEYS[1], ARGV[3])
        """, Long.class);

    private final StringRedisTemplate redis;
    private final Cache<String, List<String>> local;

    @Autowired
    AssistantMemory(StringRedisTemplate redis, @Value("${app.assistant.redis-enabled:false}") boolean enabled) {
        this(enabled ? redis : null, Ticker.systemTicker());
    }

    AssistantMemory(StringRedisTemplate redis, Ticker ticker) {
        this.redis = redis;
        local = Caffeine.newBuilder().ticker(ticker).maximumSize(5000).expireAfterWrite(TTL).build();
    }

    public static String sessionCookie(boolean logout, boolean secure) {
        return sessionCookie(logout ? "" : UUID.randomUUID().toString(), secure);
    }

    private static String sessionCookie(String id, boolean secure) {
        var cookie = ResponseCookie.from(COOKIE, id)
                .httpOnly(true).sameSite("Lax").secure(secure).path("/api");
        if (id.isEmpty()) cookie.maxAge(0);
        return cookie.build().toString();
    }

    // Existing desktop clients need no protocol changes. Rotate this cookie on every login.
    String key(boolean teacher) {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || !(auth.getPrincipal() instanceof User user)
                || user.getId() == null || !(teacher ? "TEACHER" : "ADMIN").equals(user.getRole())
                || !(RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes context))
            return null;
        var request = context.getRequest();
        var cookie = WebUtils.getCookie(request, COOKIE);
        String id;
        try {
            if (cookie == null) throw new IllegalArgumentException();
            id = UUID.fromString(cookie.getValue()).toString();
        } catch (IllegalArgumentException invalid) {
            if (context.getResponse() == null) return null;
            id = UUID.randomUUID().toString();
            String header = sessionCookie(id, request.isSecure() || "https".equals(request.getHeader("X-Forwarded-Proto")));
            context.getResponse().addHeader(HttpHeaders.SET_COOKIE, header);
        }
        return "aface:assistant:v1:" + user.getRole() + ":" + user.getId() + ":" + id;
    }

    List<String> read(String key) {
        if (key == null) return List.of();
        List<String> cached = local.getIfPresent(key);
        if (cached != null) return cached;
        if (redis != null) {
            try {
                var turns = redis.opsForList().range(key, 0, LIMIT - 1);
                if (turns != null) return List.copyOf(turns);
            } catch (DataAccessException offline) {
                fallback();
            }
        }
        return List.of();
    }

    // Values are curated topic identifiers only. No user text, student IDs or model output.
    void remember(String key, String topic, List<String> history) {
        if (key == null) return;
        if (redis != null && local.getIfPresent(key) == null) {
            try {
                redis.execute(APPEND, List.of(key), topic, Integer.toString(LIMIT), Long.toString(TTL.toSeconds()));
                return;
            } catch (DataAccessException offline) {
                fallback();
            }
        }
        local.asMap().compute(key, (ignored, current) -> {
            var turns = new ArrayList<>(current == null ? history : current);
            turns.addFirst(topic);
            return List.copyOf(turns.subList(0, Math.min(LIMIT, turns.size())));
        });
    }

    private static void fallback() {
        LoggerFactory.getLogger(AssistantMemory.class).warn("Assistant memory using local cache because Redis is unavailable");
    }
}
