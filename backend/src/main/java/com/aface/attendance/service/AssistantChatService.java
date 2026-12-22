package com.aface.attendance.service;

import com.aface.attendance.entity.Student;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.StudentRepository;
import com.aface.attendance.repository.TeacherRepository;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;
import java.util.function.Consumer;
import java.util.function.Function;

@Service
public class AssistantChatService {
    private final StudentRepository students;
    private final TeacherRepository teachers;
    private final RestClient client;
    private final String model;
    private final AssistantMemory memory;

    @Value("${app.assistant.thinking-enabled:false}")
    private boolean thinkingEnabled;

    public AssistantChatService(StudentRepository students, TeacherRepository teachers, AssistantMemory memory,
            @Value("${app.assistant.base-url:http://127.0.0.1:17575/v1}") String url,
            @Value("${app.assistant.model:qwen3}") String model,
            @Value("${app.assistant.api-key:}") String key) {
        this.memory = memory;
        this.students = students;
        this.teachers = teachers;
        this.model = model;
        var http = new org.springframework.http.client.SimpleClientHttpRequestFactory();
        http.setConnectTimeout(1000);
        http.setReadTimeout(2500);
        var builder = RestClient.builder().baseUrl(url).requestFactory(http);
        if (!key.isBlank())
            builder.defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + key);
        this.client = builder.build();
    }

    public Map<String, String> adminChat(String message) throws Exception {
        return adminChat(message, null);
    }

    public Map<String, String> adminChat(String message, Consumer<String> emit) throws Exception {
        return chat(message, false, students::findByMssv, emit);
    }

    public Map<String, String> teacherChat(String message) throws Exception {
        return teacherChat(message, null);
    }

    public Map<String, String> teacherChat(String message, Consumer<String> emit) throws Exception {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof User user))
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập lại");
        if (!"TEACHER".equals(user.getRole()))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ giảng viên được sử dụng trợ lý này");
        var teacher = teachers.findByUserId(user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Tài khoản chưa liên kết với hồ sơ giảng viên"));
        return chat(message, true, mssv -> students.findByMssvForTeacher(mssv, teacher.getId()), emit);
    }

    private Map<String, String> chat(String message, boolean teacher, Function<String, Optional<Student>> lookup,
            Consumer<String> emit) {
        if (message == null || message.isBlank() || message.length() > 4000)
            throw new IllegalArgumentException("Tin nhắn phải có từ 1 đến 4000 ký tự");
        String key = memory.key(teacher);
        var history = memory.read(key);
        var result = support(AssistantGuide.normalize(message), teacher, lookup, history);
        String reply = result.text();
        if (emit != null) {
            for (String sentence : reply.split("(?<=\\. )"))
                emit.accept(sentence);
        }
        memory.remember(key, result.topic(), history);
        return Map.of("reply", reply);
    }

    private AssistantDialogue.Reply support(String q, boolean teacher, Function<String, Optional<Student>> lookup, List<String> history) {
        var direct = AssistantDialogue.respond(q, teacher, history);
        if (direct != null)
            return direct;
        var request = AssistantGuide.LOOKUP.matcher(q);
        if (request.matches() && request.group(1).matches(".*[0-9].*")
                && (!q.equals(request.group(1)) || q.matches("[a-z]{0,5}[0-9]{3,}[a-z0-9]*"))) {
            String code = request.group(1).toUpperCase(Locale.ROOT);
            return AssistantDialogue.lookup(lookup.apply(code).map(s -> "MSSV " + s.getMssv() + " — " + s.getName()
                    + (s.getClassName() == null ? "" : ", lớp " + s.getClassName())
                    + (s.getCourseYear() == null ? "" : ", khóa " + s.getCourseYear()) + ".")
                    .orElse("Không tìm thấy sinh viên trong phạm vi được phép. Hãy kiểm tra lại MSSV."));
        }
        var topics = AssistantGuide.matches(q, teacher);
        if (topics.isEmpty())
            return AssistantDialogue.unknown(AssistantGuide.contains(q, "aface|ung dung|he thong diem danh"));
        var best = topics.getFirst();
        // Keep specific phrases ahead of their generic subtopics.
        var choices = topics.stream().filter(m -> m == best || !best.phrase().contains(m.phrase()))
                .limit(4).toList();
        if (choices.size() == 1 || best.phrase().split(" ").length > choices.get(1).phrase().split(" ").length)
            return AssistantDialogue.guide(best.topic());
        String previous = AssistantDialogue.lastSubject(history, teacher);
        var continued = choices.stream().filter(c -> c.topic().title().equals(previous)).findFirst();
        if (continued.isPresent()) return AssistantDialogue.guide(continued.get().topic());
        return AssistantDialogue.guide(chooseTopic(choices, q));
    }

    // Send only phrases from the curated catalog. Never send raw messages or
    // database results.
    private AssistantGuide.Topic chooseTopic(List<AssistantGuide.Match> choices, String q) {
        var fallback = choices.getFirst().topic();
        var options = new StringBuilder("Mục đích:");
        for (String intent : List.of("loi", "khong the", "khong mo duoc", "xem", "tao", "sua", "nhap", "xuat", "tai",
                "xoa", "mo", "dong", "kiem tra")) {
            if (AssistantGuide.contains(q, intent))
                options.append(" ").append(intent);
        }
        options.append("\n");
        for (int i = 0; i < choices.size(); i++) {
            var match = choices.get(i);
            options.append(i + 1).append(". ").append(match.topic().title()).append(" (")
                    .append(match.phrase()).append(")\n");
        }
        Map<String, Object> body = new HashMap<>();
        body.put("model", model);
        body.put("messages", List.of(
                Map.of("role", "system", "content",
                        "Chọn một mục trợ giúp AFace cụ thể nhất phù hợp các từ khóa. Chỉ trả về số thứ tự."),
                Map.of("role", "user", "content", options.toString())));
        body.put("stream", false);
        body.put("max_tokens", 4);
        body.put("temperature", 0);
        if (!thinkingEnabled && model.toLowerCase(Locale.ROOT).contains("qwen3"))
            body.put("reasoning_effort", "none");
        try {
            JsonNode response = client.post().uri("/chat/completions").body(body).retrieve().body(JsonNode.class);
            if (response != null) {
                String choice = response.path("choices").path(0).path("message").path("content").asText("").trim();
                if (choice.matches("[1-4]") && Integer.parseInt(choice) <= choices.size())
                    return choices.get(Integer.parseInt(choice) - 1).topic();
            }
        } catch (org.springframework.web.client.RestClientException ignored) {
            // The local help catalog remains available when Ollama is offline.
        }
        return fallback;
    }
}
