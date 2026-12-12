package com.aface.attendance.controller;

import com.aface.attendance.service.AssistantChatService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import java.util.List;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AssistantAccessTest {
    @Configuration
    @EnableMethodSecurity
    static class Config {
        @Bean AssistantChatService assistant() { return mock(AssistantChatService.class); }
        @Bean TeacherAssistantController teacher(AssistantChatService assistant) { return new TeacherAssistantController(assistant); }
        @Bean AdminAssistantController admin(AssistantChatService assistant) { return new AdminAssistantController(assistant); }
    }
    @AfterEach void clear() { SecurityContextHolder.clearContext(); }
    void role(String role) {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken("test",null,List.of(new SimpleGrantedAuthority("ROLE_"+role))));
    }

    @Test void teacherCanChatButCannotUseAdminEndpoint() throws Exception {
        try (var context = new AnnotationConfigApplicationContext(Config.class)) {
            var service = context.getBean(AssistantChatService.class);
            when(service.teacherChat("hello")).thenReturn(Map.of("reply","hello"));
            role("TEACHER");
            assertNotNull(context.getBean(TeacherAssistantController.class).chat(new TeacherAssistantController.ChatRequest("hello")));
            assertThrows(AccessDeniedException.class,()->context.getBean(AdminAssistantController.class).chat(new AdminAssistantController.ChatRequest("hello")));
            verify(service).teacherChat("hello");verify(service,never()).adminChat(anyString());
        }
    }

    @Test void studentCannotUseEitherAssistantEndpoint() {
        try (var context = new AnnotationConfigApplicationContext(Config.class)) {
            role("STUDENT");
            assertThrows(AccessDeniedException.class,()->context.getBean(TeacherAssistantController.class).chat(new TeacherAssistantController.ChatRequest("hello")));
            assertThrows(AccessDeniedException.class,()->context.getBean(AdminAssistantController.class).chat(new AdminAssistantController.ChatRequest("hello")));
            verifyNoInteractions(context.getBean(AssistantChatService.class));
        }
    }
}
