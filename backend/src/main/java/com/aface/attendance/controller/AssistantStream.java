package com.aface.attendance.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.Map;
import java.util.function.Consumer;

final class AssistantStream {
    private static final ObjectMapper JSON = new ObjectMapper();

    interface Chat {
        void run(Consumer<String> emit) throws Exception;
    }

    static void write(HttpServletResponse response, Chat chat) throws Exception {
        response.setHeader("X-Accel-Buffering", "no");
        response.setHeader("Cache-Control", "no-store");
        Consumer<Map<String, ?>> send = event -> {
            try {
                response.setContentType("application/x-ndjson");
                var out = response.getOutputStream();
                out.write(JSON.writeValueAsBytes(event));
                out.write('\n');
                out.flush();
            } catch (IOException ex) {
                throw new UncheckedIOException(ex);
            }
        };
        try {
            chat.run(part -> send.accept(Map.of("text", part)));
        } catch (Exception ex) {
            if (!response.isCommitted() || ex instanceof UncheckedIOException) throw ex;
            send.accept(Map.of("error", true));
            return;
        }
        send.accept(Map.of("done", true));
    }
}
