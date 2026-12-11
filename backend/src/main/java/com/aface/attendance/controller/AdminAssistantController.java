package com.aface.attendance.controller;

import com.aface.attendance.dto.response.ApiResponse;
import com.aface.attendance.repository.StudentRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;

import java.util.*;

@RestController
@RequestMapping("/api/admin/assistant")
@PreAuthorize("hasRole('ADMIN')")
public class AdminAssistantController {
    private final StudentRepository students;
    private final ObjectMapper mapper;
    private final RestClient client;
    private final String model;

    public AdminAssistantController(StudentRepository students, ObjectMapper mapper,
            @Value("${app.assistant.base-url:http://127.0.0.1:17575/v1}") String url,
            @Value("${app.assistant.model:qwen3}") String model,
            @Value("${app.assistant.api-key:}") String key) {
        this.students = students;
        this.mapper = mapper;
        this.model = model;
        var builder = RestClient.builder().baseUrl(url);
        if (!key.isBlank()) builder.defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + key);
        this.client = builder.build();
    }

    public record ChatRequest(String message) {}

    @PostMapping("/chat")
    public ApiResponse<Map<String, String>> chat(@RequestBody ChatRequest request) throws Exception {
        if (request.message() == null || request.message().isBlank() || request.message().length() > 4000)
            throw new IllegalArgumentException("Tin nhắn phải có từ 1 đến 4000 ký tự");
        var messages = new ArrayList<Map<String, Object>>();
        messages.add(Map.of("role", "system", "content", "Bạn là trợ lý admin. Trả lời bằng tiếng Việt. Chỉ tra cứu MSSV bằng công cụ được cung cấp. Nếu người dùng muốn nhập Excel, hướng dẫn dùng phần nhập bên dưới. Không khẳng định đã thực hiện thao tác khi chưa có kết quả."));
        messages.add(Map.of("role", "user", "content", request.message()));
        var tool = Map.of("type", "function", "function", Map.of("name", "find_student", "description", "Tìm hồ sơ sinh viên theo đúng mã số sinh viên", "parameters", Map.of("type", "object", "properties", Map.of("mssv", Map.of("type", "string", "description", "Mã số sinh viên")), "required", List.of("mssv"))));
        JsonNode answer = call(messages, List.of(tool));
        JsonNode calls = answer.path("tool_calls");
        if (calls.isArray() && !calls.isEmpty()) {
            messages.add(mapper.convertValue(answer, new com.fasterxml.jackson.core.type.TypeReference<Map<String, Object>>() {}));
            if (calls.size() > 3) throw new IllegalArgumentException("Quá nhiều yêu cầu tra cứu");
            for (JsonNode call : calls) {
                if (!"find_student".equals(call.path("function").path("name").asText())) throw new IllegalArgumentException("Công cụ không được hỗ trợ");
                String mssv = mapper.readTree(call.path("function").path("arguments").asText("{}")).path("mssv").asText().trim();
                if (mssv.isEmpty() || mssv.length() > 100) throw new IllegalArgumentException("MSSV không hợp lệ");
                var result = students.findByMssv(mssv).<Map<String, Object>>map(s -> Map.of("mssv", s.getMssv(), "name", s.getName(), "className", Objects.toString(s.getClassName(), ""), "courseYear", Objects.toString(s.getCourseYear(), ""))).orElse(Map.of("message", "Không tìm thấy sinh viên"));
                messages.add(Map.of("role", "tool", "tool_call_id", call.path("id").asText(), "content", mapper.writeValueAsString(result)));
            }
            answer = call(messages, List.of());
        }
        String content = answer.path("content").asText();
        return ApiResponse.success(Map.of("reply", content.isBlank() ? "Không nhận được câu trả lời từ Qwen." : content));
    }

    private JsonNode call(List<Map<String, Object>> messages, List<?> tools) {
        Map<String, Object> body = new HashMap<>();
        body.put("model", model); body.put("messages", messages); body.put("stream", false);
        if (!tools.isEmpty()) body.put("tools", tools);
        JsonNode response = client.post().uri("/chat/completions").body(body).retrieve().body(JsonNode.class);
        if (response == null || response.path("choices").isEmpty()) throw new IllegalStateException("Qwen không trả về kết quả");
        return response.path("choices").get(0).path("message");
    }
}
