package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.service.AssistantChatService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/teacher/assistant")
@PreAuthorize("hasRole('TEACHER')")
@RequiredArgsConstructor
public class TeacherAssistantController {
    private final AssistantChatService assistant;
    public record ChatRequest(String message) {}

    @PostMapping("/chat")
    public ApiResponse<Map<String, String>> chat(@RequestBody ChatRequest request) throws Exception {
        return ApiResponse.success(assistant.teacherChat(request.message()));
    }

    @PostMapping(value = "/chat/stream", produces = "application/x-ndjson")
    public void stream(@RequestBody ChatRequest request, jakarta.servlet.http.HttpServletResponse response) throws Exception {
        AssistantStream.write(response, emit -> assistant.teacherChat(request.message(), emit));
    }
}
