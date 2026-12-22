package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/admin/assistant")
@PreAuthorize("hasRole('ADMIN')")
public class AdminAssistantController {
    private final com.aface.attendance.service.AssistantChatService assistant;

    public AdminAssistantController(com.aface.attendance.service.AssistantChatService assistant) {
        this.assistant = assistant;
    }

    public record ChatRequest(String message) {}

    @PostMapping("/chat")
    public ApiResponse<Map<String, String>> chat(@RequestBody ChatRequest request) throws Exception {
        return ApiResponse.success(assistant.adminChat(request.message()));
    }

    @PostMapping(value = "/chat/stream", produces = "application/x-ndjson")
    public void stream(@RequestBody ChatRequest request, jakarta.servlet.http.HttpServletResponse response) throws Exception {
        AssistantStream.write(response, emit -> assistant.adminChat(request.message(), emit));
    }
}
