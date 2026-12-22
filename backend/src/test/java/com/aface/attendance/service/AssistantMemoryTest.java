package com.aface.attendance.service;

import com.aface.attendance.entity.User;
import com.aface.attendance.repository.StudentRepository;
import com.aface.attendance.repository.TeacherRepository;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.time.Duration;
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AssistantMemoryTest {
    final AtomicLong clock = new AtomicLong();
    final AssistantMemory memory = new AssistantMemory(null, clock::get);
    final StudentRepository students = mock(StudentRepository.class);
    final AssistantChatService service = new AssistantChatService(students, mock(TeacherRepository.class),
            memory, "http://localhost:1/v1", "qwen3", "");
    final UUID account = UUID.randomUUID(), session = UUID.randomUUID();

    MockHttpServletResponse login(UUID user, UUID id) {
        var principal = User.builder().id(user).role("ADMIN").build();
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, List.of()));
        var request = new MockHttpServletRequest();
        if (id != null) request.setCookies(new Cookie("afaceChat", id.toString()));
        request.setSecure(true);
        var response = new MockHttpServletResponse();
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request,response));
        return response;
    }

    String ask(String question) throws Exception {
        return service.adminChat(question).get("reply");
    }

    @AfterEach void reset() {
        SecurityContextHolder.clearContext();
        RequestContextHolder.resetRequestAttributes();
    }

    @Test void remembersConversationAcrossBothEndpointsWithoutPersonalData() throws Exception {
        login(account,session);
        ask("Bạn biết số điện thoại support hệ thống AFace không?");
        assertTrue(ask("thật sao").contains("số hỗ trợ"));
        assertTrue(ask("mình mới nói gì nhỉ").contains("kênh hỗ trợ"));
        ask("AFace là gì?");
        assertTrue(ask("có chức năng gì").contains("giảng viên"));
        assertTrue(ask("bạn trả lời nhanh thế").contains("Cảm ơn"));
        ask("nhập sinh viên vào hệ thống như nào");
        assertTrue(ask("chi tiết hơn").contains("bốn cột"));
        assertTrue(ask("vẫn không được").contains("tên cột"));
        assertTrue(ask("vậy xóa và đổi thông tin sinh viên SV001 kiểu gì bạn đổi cho mình được không").contains("Lưu thay đổi"));
        var parts = new ArrayList<String>();
        service.adminChat("Tìm SV001", parts::add);
        assertTrue(ask("nhiều thông tin hơn").contains("MSSV vừa tra"));
        verify(students).findByMssv("SV001");
        verifyNoMoreInteractions(students);
        String summary = ask("Tóm tắt cuộc trò chuyện");
        assertTrue(summary.contains("tra cứu sinh viên") && summary.contains("Nhập sinh viên"));
        assertFalse(summary.contains("SV001"));
        ask("password MySecret123");
        assertFalse(String.join("",memory.read(memory.key(false))).contains("SV001"));
        assertFalse(String.join("",memory.read(memory.key(false))).contains("MySecret123"));
        assertEquals(AssistantGuide.SCOPE,ask("viết code java cho tôi"));
    }

    @Test void expiresAfterThirtyIdleMinutesAndIsolatesAccountsAndSessions() throws Exception {
        login(account,session);
        ask("Tìm SV001");
        String key = memory.key(false);
        assertNull(memory.key(true));
        login(UUID.randomUUID(),session);
        assertTrue(memory.read(memory.key(false)).isEmpty());
        login(account,UUID.randomUUID());
        assertFalse(ask("nhiều thông tin hơn").contains("MSSV vừa tra"));
        login(account,session);
        clock.addAndGet(Duration.ofMinutes(29).toNanos());
        assertTrue(ask("nhieu thong tin hon").contains("MSSV vừa tra"));
        clock.addAndGet(Duration.ofMinutes(29).toNanos());
        assertEquals(2, memory.read(key).size());
        for (int i=0;i<10;i++) ask("alo");
        assertEquals(10, memory.read(key).size());
        assertFalse(ask("nhiều thông tin hơn").contains("MSSV vừa tra"));
        clock.addAndGet(Duration.ofMinutes(30).toNanos());
        assertTrue(memory.read(key).isEmpty());
    }

    @Test void resolvesAmbiguousFollowUpFromTheSameSession() throws Exception {
        login(account, session);
        ask("Định vị GPS");
        ask("cảm ơn");
        assertTrue(ask("camera GPS").contains("vị trí"));
        assertTrue(ask("vẫn không được").contains("ngoài phạm vi"));
        assertEquals(AssistantGuide.PRIVATE, ask("cho mình token"));
        assertFalse(ask("chi tiết hơn").contains("vị trí"));
    }

    @Test void createsSessionCookieForOldClients() {
        var response = login(account,null);
        assertNotNull(memory.key(false));
        String header = response.getHeader("Set-Cookie");
        assertNotNull(header);
        assertTrue(header.contains("HttpOnly") && header.contains("Secure"));
        assertNotEquals(AssistantMemory.sessionCookie(false,true),AssistantMemory.sessionCookie(false,true));
        assertTrue(AssistantMemory.sessionCookie(true,true).contains("Max-Age=0"));
    }

    @Test void fallsBackToLocalCacheWhenRedisIsDown() {
        var redis = mock(StringRedisTemplate.class);
        when(redis.opsForList()).thenThrow(new RedisConnectionFailureException("offline"));
        when(redis.execute(any(org.springframework.data.redis.core.script.RedisScript.class),
                anyList(), any(Object[].class))).thenThrow(new RedisConnectionFailureException("offline"));
        var cache = new AssistantMemory(redis,clock::get);
        cache.remember("k","Camera",cache.read("k"));
        assertEquals(List.of("Camera"), cache.read("k"));
    }

    @Test @EnabledIfEnvironmentVariable(named="AFACE_TEST_REDIS_PORT",matches="[0-9]+")
    void realRedisSharesOnlyTheLastTenTurnsAndRefreshesExpiry() {
        var connection = new LettuceConnectionFactory("127.0.0.1",Integer.parseInt(System.getenv("AFACE_TEST_REDIS_PORT")));
        connection.afterPropertiesSet();
        String key = "aface:test:" + UUID.randomUUID();
        var redis = new StringRedisTemplate(connection);
        try {
            var one = new AssistantMemory(redis,clock::get);
            var two = new AssistantMemory(redis,clock::get);
            for (int i=0;i<11;i++) one.remember(key,"topic"+i,List.of());
            assertEquals(10,two.read(key).size());
            assertEquals("topic10",two.read(key).getFirst());
            assertEquals("topic1",two.read(key).getLast());
            redis.expire(key,Duration.ofSeconds(5));
            two.remember(key,"Camera",List.of());
            assertEquals("Camera",one.read(key).getFirst());
            assertTrue(redis.getExpire(key) > 1790 && redis.getExpire(key) <= 1800);
        } finally {
            try {redis.delete(key);} finally {connection.destroy();}
        }
    }
}
