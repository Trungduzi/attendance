package com.aface.attendance.service;

import com.aface.attendance.entity.Student;
import com.aface.attendance.entity.Teacher;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.StudentRepository;
import com.aface.attendance.repository.TeacherRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class AssistantChatServiceTest {
    final StudentRepository students = mock(StudentRepository.class);
    final TeacherRepository teachers = mock(TeacherRepository.class);
    final ObjectMapper mapper = new ObjectMapper();
    final UUID userId = UUID.randomUUID(), teacherId = UUID.randomUUID();
    final AssistantChatService service = new AssistantChatService(students, teachers, mapper, "http://qwen/v1", "qwen3", "");
    final RestClient.Builder builder = RestClient.builder().baseUrl("http://qwen/v1");
    final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

    AssistantChatServiceTest() {
        ReflectionTestUtils.setField(service, "client", builder.build());
        auth("TEACHER");
        when(teachers.findByUserId(userId)).thenReturn(Optional.of(Teacher.builder().id(teacherId).userId(userId).build()));
    }

    void auth(String role) {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                User.builder().id(userId).role(role).build(), null, List.of()));
    }

    @AfterEach void clear() { SecurityContextHolder.clearContext(); server.verify(); }

    String response(Object message) throws Exception {
        return mapper.writeValueAsString(Map.of("choices", List.of(Map.of("message", message))));
    }

    void tool(String name, String arguments) throws Exception {
        server.expect(requestTo("http://qwen/v1/chat/completions"))
                .andRespond(withSuccess(response(Map.of("role", "assistant", "tool_calls", List.of(
                        Map.of("id", "call-1", "type", "function", "function", Map.of("name", name, "arguments", arguments))))), MediaType.APPLICATION_JSON));
    }

    void answerCheckingTool(String result) throws Exception {
        server.expect(requestTo("http://qwen/v1/chat/completions"))
                .andExpect(jsonPath("$.messages[3].role").value("tool"))
                .andExpect(jsonPath("$.messages[3].content").value(result))
                .andRespond(withSuccess(response(Map.of("role", "assistant", "content", "Đã tra cứu.")), MediaType.APPLICATION_JSON));
    }

    @Test void teacherLookupUsesAuthenticatedAssignmentAndOnlyReturnsBasicProfile() throws Exception {
        var student = Student.builder().mssv("SV001").name("Own Student").className("CT01").courseYear("2026").email("private@example.invalid").build();
        when(students.findByMssvForTeacher("SV001", teacherId)).thenReturn(Optional.of(student));
        tool("find_student", "{\"mssv\":\"SV001\",\"teacherId\":\"attacker-controlled\"}");
        server.expect(requestTo("http://qwen/v1/chat/completions"))
                .andExpect(request -> {
                    var body = mapper.readTree(((org.springframework.mock.http.client.MockClientHttpRequest) request).getBodyAsString());
                    var profile = mapper.readTree(body.path("messages").get(3).path("content").asText());
                    assertEquals("Own Student", profile.path("name").asText());
                    assertEquals("SV001", profile.path("mssv").asText());
                    assertFalse(profile.has("email"));
                    assertFalse(profile.has("userId"));
                })
                .andRespond(withSuccess(response(Map.of("content", "Own student found.")), MediaType.APPLICATION_JSON));
        assertEquals("Own student found.", service.teacherChat("Tìm SV001").get("reply"));
        verify(students).findByMssvForTeacher("SV001", teacherId);
        verify(students, never()).findByMssv(anyString());
    }

    @Test void outsideScopeAndMissingStudentReturnIdenticalToolResult() throws Exception {
        for (String code : List.of("OUTSIDE", "MISSING")) {
            when(students.findByMssvForTeacher(code, teacherId)).thenReturn(Optional.empty());
            tool("find_student", mapper.writeValueAsString(Map.of("mssv", code)));
            answerCheckingTool(mapper.writeValueAsString(Map.of("message", "Không tìm thấy sinh viên trong phạm vi được phép")));
        }
        service.teacherChat("Tìm OUTSIDE");
        service.teacherChat("Tìm MISSING");
        verify(students, never()).findByMssv(anyString());
    }

    @Test void unlinkedTeacherIsRejectedBeforeSendingAnythingToModel() {
        when(teachers.findByUserId(userId)).thenReturn(Optional.empty());
        assertEquals(403, assertThrows(ResponseStatusException.class, () -> service.teacherChat("Xin chào")).getStatusCode().value());
        verifyNoInteractions(students);
    }

    @Test void studentAndAdminCannotUseTeacherLookupService() {
        for (String role : List.of("STUDENT", "ADMIN")) {
            auth(role);
            assertEquals(403, assertThrows(ResponseStatusException.class, () -> service.teacherChat("Tìm SV001")).getStatusCode().value());
        }
        verifyNoInteractions(students, teachers);
    }

    @Test void generalConversationDoesNotReadStudentRecords() throws Exception {
        server.expect(requestTo("http://qwen/v1/chat/completions"))
                .andExpect(jsonPath("$.messages[0].content", org.hamcrest.Matchers.containsString("Không có quyền nhập Excel")))
                .andRespond(withSuccess(response(Map.of("content", "Xin chào thầy cô.")), MediaType.APPLICATION_JSON));
        assertEquals("Xin chào thầy cô.", service.teacherChat("Xin chào").get("reply"));
        verifyNoInteractions(students);
    }

    @Test void unsupportedToolCannotReadOrWriteData() throws Exception {
        tool("import_students", "{\"mssv\":\"SV001\"}");
        assertThrows(IllegalArgumentException.class, () -> service.teacherChat("Nhập dữ liệu"));
        verifyNoInteractions(students);
    }

    @Test void malformedToolArgumentsDoNotReadRecords() throws Exception {
        tool("find_student", "not-json");
        assertThrows(IllegalArgumentException.class, () -> service.teacherChat("Tìm sinh viên"));
        verifyNoInteractions(students);
    }

    @Test void adminLookupRetainsExistingContract() throws Exception {
        auth("ADMIN");
        when(students.findByMssv("SV001")).thenReturn(Optional.empty());
        tool("find_student", "{\"mssv\":\"SV001\"}");
        answerCheckingTool(mapper.writeValueAsString(Map.of("message", "Không tìm thấy sinh viên trong phạm vi được phép")));
        assertEquals("Đã tra cứu.", service.adminChat("Tìm SV001").get("reply"));
        verify(students).findByMssv("SV001");
        verifyNoInteractions(teachers);
    }

    @Test void emptyAndOversizedMessagesNeverReachModel() {
        for (String message : Arrays.asList(null, " ", "a".repeat(4001)))
            assertThrows(IllegalArgumentException.class, () -> service.teacherChat(message));
        verifyNoInteractions(students);
    }

    String delta(Object data) throws Exception {
        return "data: " + mapper.writeValueAsString(Map.of("choices", List.of(Map.of("delta", data)))) + "\n\n";
    }

    @Test void teacherStreamCombinesToolArgumentsAndOnlyEmitsAnswer() throws Exception {
        var first = Map.of("index", 0, "id", "call-1", "function", Map.of("name", "find_student", "arguments", "{\"mssv\":\"SV"));
        var last = Map.of("index", 0, "function", Map.of("arguments", "001\"}"));
        server.expect(requestTo("http://qwen/v1/chat/completions"))
                .andExpect(jsonPath("$.stream").value(true))
                .andExpect(jsonPath("$.reasoning_effort").value("none"))
                .andRespond(withSuccess(delta(Map.of("tool_calls", List.of(first))) +
                        delta(Map.of("tool_calls", List.of(last))) + "data: [DONE]\n\n", MediaType.TEXT_EVENT_STREAM));
        server.expect(requestTo("http://qwen/v1/chat/completions"))
                .andExpect(jsonPath("$.messages[3].tool_call_id").value("call-1"))
                .andRespond(withSuccess(delta(Map.of("reasoning","hidden")) + delta(Map.of("content","Xin ")) +
                        delta(Map.of("content","chào")) + "data: [DONE]\n\n", MediaType.TEXT_EVENT_STREAM));
        var parts = new ArrayList<String>();
        service.teacherChat("SV001", parts::add);
        verify(students).findByMssvForTeacher("SV001", teacherId);
        assertEquals(List.of("Xin ", "chào"), parts);
    }

    @Test void rejectsIncompleteStreamAfterEmittingFirstText() throws Exception {
        ReflectionTestUtils.setField(service, "thinkingEnabled", true);
        server.expect(requestTo("http://qwen/v1/chat/completions"))
                .andExpect(jsonPath("$.reasoning_effort").doesNotExist())
                .andRespond(withSuccess(delta(Map.of("content","partial")), MediaType.TEXT_EVENT_STREAM));
        var parts = new ArrayList<String>();
        assertThrows(org.springframework.web.client.RestClientException.class, () -> service.adminChat("hello", parts::add));
        assertEquals(List.of("partial"), parts);
    }
}
