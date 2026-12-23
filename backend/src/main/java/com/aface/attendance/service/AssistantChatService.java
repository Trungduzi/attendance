package com.aface.attendance.service;

import com.aface.attendance.entity.Student;
import com.aface.attendance.entity.User;
import com.aface.attendance.repository.StudentRepository;
import com.aface.attendance.repository.TeacherRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;
import java.util.function.Consumer;
import java.util.function.Function;

@Service
public class AssistantChatService {
    private final StudentRepository students;
    private final TeacherRepository teachers;
    private final AssistantMemory memory;
    private final AssistantGenerator generator;

    public AssistantChatService(StudentRepository students, TeacherRepository teachers,
                                AssistantMemory memory, AssistantGenerator generator) {
        this.memory = memory;
        this.students = students;
        this.teachers = teachers;
        this.generator = generator;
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
        String question = AssistantGuide.normalize(message);
        var topics = AssistantGuide.matches(question, teacher);
        var result = support(message, question, teacher, lookup, history, topics);
        String reply = null;
        if (result.generative()) {
            var sources = new LinkedHashSet<String>();
            sources.add(result.text());
            for (var match : topics) {
                if (sources.size() >= 3) break;
                sources.add(match.topic().answer());
            }
            if (AssistantGuide.isStudentImport(result.topic())) {
                // Validate the whole import instruction before sending even the first sentence.
                reply = generator.answer(message, teacher, List.of(),
                        "Chỉ hướng dẫn nhập danh sách từ Excel.\n" + String.join("\n", sources), null);
                if (reply != null && AssistantGuide.contains(AssistantGuide.normalize(reply),
                        "gui tim|go tim|nhap tim|tim kem|tim mssv|tim ma sinh vien|tra cuu"))
                    reply = null;
                if (reply != null && emit != null) emit.accept(reply);
            } else {
                reply = generator.answer(message, teacher, AssistantDialogue.contextFor(result, history, teacher),
                        String.join("\n", sources), emit);
            }
        }
        if (reply == null) {
            reply = result.text();
            if (emit != null) emit.accept(reply);
        }
        memory.remember(key, result.topic(), history);
        return Map.of("reply", reply);
    }

    private AssistantDialogue.Reply support(String message, String q, boolean teacher, Function<String, Optional<Student>> lookup, List<String> history, List<AssistantGuide.Match> topics) {
        var direct = AssistantDialogue.respond(q, teacher, history);
        if (direct != null)
            return direct;
        var request = AssistantGuide.LOOKUP.matcher(q);
        if (request.matches() && request.group(1).matches(".*[0-9].*")
                && (!q.equals(request.group(1)) || q.matches("[a-z]{0,5}[0-9]{3,}[a-z0-9]*"))) {
            String code = request.group(1).toUpperCase(Locale.ROOT);
            var student = lookup.apply(code);
            return AssistantDialogue.lookup(student.map(s -> "MSSV " + s.getMssv() + " — " + s.getName()
                    + (s.getClassName() == null ? "" : ", lớp " + s.getClassName())
                    + (s.getCourseYear() == null ? "" : ", khóa " + s.getCourseYear()) + ".")
                    .orElse("Không tìm thấy sinh viên trong phạm vi được phép. Hãy kiểm tra lại MSSV."), student.isPresent());
        }
        if (topics.isEmpty() && AssistantDialogue.FOUND.equals(AssistantDialogue.lastSubject(history, teacher))
                && generator.continuesLookup(message))
            return AssistantDialogue.lookupDetails(AssistantDialogue.FOUND, teacher);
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
        return AssistantDialogue.guide(best.topic());
    }
}
