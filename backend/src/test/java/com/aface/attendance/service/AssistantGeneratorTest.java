package com.aface.attendance.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class AssistantGeneratorTest {
    final ObjectMapper mapper = new ObjectMapper();
    final String url = "http://ollama:11434/v1";
    final AssistantGenerator generator = new AssistantGenerator(mapper,url,"qwen3:1.7b","",false);
    final RestClient.Builder builder = RestClient.builder().baseUrl(url);
    final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

    AssistantGeneratorTest() {
        ReflectionTestUtils.setField(generator,"client",builder.build());
    }

    @AfterEach void verify() {server.verify();}

    String chunk(String text) throws Exception {
        return "data: " + mapper.writeValueAsString(Map.of("choices",
                List.of(Map.of("delta",Map.of("content",text))))) + "\n\n";
    }

    @Test void infersLookupIntentFromRedactedConversation() {
        server.expect(requestTo(url+"/chat/completions"))
                .andExpect(jsonPath("$.messages[1].role").value("user"))
                .andExpect(jsonPath("$.messages[2].role").value("assistant"))
                .andExpect(jsonPath("$.messages[3].content").value("ít thế"))
                .andRespond(withSuccess("""
                    {"choices":[{"message":{"content":"YES"}}]}
                    """, MediaType.APPLICATION_JSON));
        assertTrue(generator.continuesLookup("ít thế"));
    }

    @Test void writesFullAnswerWithRoleHistoryAndSanitizedMessage() {
        server.expect(requestTo(url+"/chat/completions"))
                .andExpect(jsonPath("$.stream").value(false))
                .andExpect(jsonPath("$.reasoning_effort").value("none"))
                .andExpect(jsonPath("$.tools").doesNotExist())
                .andExpect(jsonPath("$.messages[1].content").value("Còn [đã ẩn] và [đã ẩn]"))
                .andExpect(request -> {
                    var bytes = ((org.springframework.mock.http.client.MockClientHttpRequest)request).getBodyAsBytes();
                    var prompt = mapper.readTree(bytes).path("messages").path(0).path("content").asText();
                    assertTrue(prompt.contains("giảng viên") && prompt.contains("Lịch dạy") && prompt.contains("Mở điểm danh"));
                })
                .andRespond(withSuccess("""
                    {"choices":[{"message":{"reasoning":"hidden","content":"Thầy cô mở Lịch dạy nhé."}}]}
                    """,MediaType.APPLICATION_JSON));
        assertEquals("Thầy cô mở Lịch dạy nhé.",generator.answer("Còn SV001 và a@example.org?",true,
                List.of("Mở điểm danh"),"Lịch dạy",null));
    }

    @Test void streamJoinsPartialWordsAndSkipsReasoning() throws Exception {
        String body = "data: {\"choices\":[{\"delta\":{\"reasoning\":\"hidden\"}}]}\n\n"
                +chunk("Chào b")+chunk("ạn! Mình ")+chunk("giúp gì được?")+"data: [DONE]\n\n";
        server.expect(requestTo(url+"/chat/completions")).andExpect(jsonPath("$.stream").value(true))
                .andRespond(withSuccess(body,MediaType.TEXT_EVENT_STREAM));
        var parts = new ArrayList<String>();
        var result = generator.answer("alo",false,List.of(),"Chào hỏi",parts::add);
        assertEquals(List.of("Chào bạn!"," Mình giúp gì được?"),parts);
        assertEquals(String.join("",parts),result);
    }

    @Test void offlineOrBlockedGenerationAllowsFallback() throws Exception {
        server.expect(requestTo(url+"/chat/completions")).andRespond(withServerError());
        server.expect(requestTo(url+"/chat/completions")).andRespond(withSuccess(
                chunk("pri")+chunk("nt('test')")+"data: [DONE]\n\n",MediaType.TEXT_EVENT_STREAM));
        var parts = new ArrayList<String>();
        assertNull(generator.answer("alo",false,List.of(),"",null));
        assertNull(generator.answer("alo",false,List.of(),"",parts::add));
        assertTrue(parts.isEmpty());
    }

    @Test void brokenConnectionNeverAppendsAnUnrelatedFallback() throws Exception {
        server.expect(requestTo(url+"/chat/completions"))
                .andRespond(withSuccess(chunk("Xin chào. Đang"),MediaType.TEXT_EVENT_STREAM));
        var parts = new ArrayList<String>();
        assertThrows(IllegalStateException.class,()->generator.answer("alo",false,List.of(),"",parts::add));
        assertEquals(List.of("Xin chào."),parts);
    }
}
