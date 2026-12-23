package com.aface.attendance.service;

import java.util.List;
import static com.aface.attendance.service.AssistantGuide.contains;

final class AssistantDialogue {
    record Reply(String topic, String text, boolean generative) {
        Reply(String topic, String text) {
            this(topic, text, !PERSONAL.equals(topic) && !OTHER.equals(topic));
        }
    }

    static Reply guide(AssistantGuide.Topic topic) {
        return new Reply(topic.title(), topic.answer());
    }

    private static final String OVERVIEW = "giới thiệu AFace";
    private static final String FEATURES = "các chức năng của AFace";
    private static final String LOOKUP = "tra cứu sinh viên theo MSSV";
    static final String FOUND = "đã hiển thị kết quả tra cứu sinh viên";
    private static final String EDIT = "chỉnh sửa hồ sơ sinh viên";
    private static final String CONTACT = "kênh hỗ trợ AFace";
    private static final String DASHBOARD = "màn hình Tổng quan";
    private static final String CONFIRM = "xác nhận lại câu trả lời";
    private static final String RECALL = "nhắc lại nội dung đã trao đổi";
    private static final String SOCIAL = "trò chuyện với trợ lý";
    private static final String OTHER = "nội dung ngoài phạm vi hỗ trợ";
    private static final String PERSONAL = "nội dung riêng tư";
    private static final String UNKNOWN = "yêu cầu chưa rõ";
    private static final List<String> LABELS = List.of(OVERVIEW, FEATURES, LOOKUP, FOUND, EDIT, CONTACT,
            DASHBOARD, CONFIRM, RECALL, SOCIAL, OTHER, PERSONAL, UNKNOWN);

    static Reply lookup(String result, boolean found) {
        return new Reply(found ? FOUND : LOOKUP, result, false);
    }

    static Reply unknown(boolean aface) {
        return aface ? new Reply(UNKNOWN, AssistantGuide.CLARIFY) : new Reply(OTHER, AssistantGuide.SCOPE);
    }

    // Read only known labels, even when the Redis value is malformed or no longer supported.
    private static boolean allowed(String label, boolean teacher) {
        return LABELS.contains(label) || AssistantGuide.byTitle(label, teacher).isPresent();
    }

    static List<String> context(List<String> history, boolean teacher) {
        return history.stream().filter(label -> allowed(label, teacher))
                .filter(label -> !PERSONAL.equals(label) && !OTHER.equals(label))
                .limit(10).toList().reversed();
    }

    static List<String> contextFor(Reply reply, List<String> history, boolean teacher) {
        // A follow-up about a record must not resume an earlier import task.
        if (FOUND.equals(reply.topic()) || LOOKUP.equals(reply.topic())) return List.of(reply.topic());
        return context(history, teacher);
    }

    private static String features(boolean teacher) {
        return teacher
            ? "Thầy cô có thể xem Lịch dạy, mở điểm danh và hiển thị QR, quản lý lớp phụ trách, xem báo cáo, tải Excel và xử lý đơn. Thầy cô muốn bắt đầu với buổi học hay xem lại kết quả?"
            : "Trong AFace, quản trị viên quản lý sinh viên, giảng viên, lớp và thời khóa biểu, nhập Excel, cấu hình và giám sát điểm danh. Giảng viên mở buổi, xem báo cáo và xử lý đơn. Sinh viên quét QR, xác thực khuôn mặt và xem kết quả. Bạn muốn mình chỉ phần nào trước?";
    }

    private static String edit(boolean teacher) {
        return teacher
            ? "Mình không thể sửa hay xóa hồ sơ thay thầy cô. Nếu thông tin sai, hãy đối chiếu danh sách trong Lớp học phần và báo quản trị viên của trường."
            : "Mình không thể thay đổi hoặc xóa hồ sơ từ chat. Để sửa, mở Sinh viên → tìm theo MSSV → mở hồ sơ → chỉnh các ô được phép rồi bấm Lưu thay đổi. Nếu muốn xóa, hãy kiểm tra quy trình của trường trước vì hồ sơ có thể liên quan đến lịch sử điểm danh.";
    }

    static String lastSubject(List<String> history, boolean teacher) {
        return history.stream().filter(t -> allowed(t, teacher))
                .filter(t -> !List.of(SOCIAL, CONFIRM, RECALL).contains(t)).findFirst().orElse("");
    }

    static Reply lookupDetails(String topic, boolean teacher) {
        return new Reply(topic, teacher
                    ? "Trong chat mình chỉ hiển thị thông tin cơ bản. Thầy cô mở Lớp học phần → chọn lớp phụ trách → tìm sinh viên vừa tra trong danh sách để xem thêm theo quyền được cấp."
                    : "Trong chat mình chỉ hiển thị mã, tên, lớp và khóa nếu có. Bạn mở Sinh viên → nhập MSSV vừa tra → chọn hồ sơ để xem thêm theo quyền được cấp. Bạn muốn xem mục nào?");
    }

    static Reply respond(String q, boolean teacher, List<String> history) {
        String direct = AssistantGuide.immediate(q, teacher);
        if (AssistantGuide.SCOPE.equals(direct)) return unknown(false);
        if (AssistantGuide.PRIVATE.equals(direct)) return new Reply(PERSONAL, direct);
        if (AssistantGuide.CONTACT.equals(direct)) return new Reply(CONTACT, direct);
        if (AssistantGuide.TEACHER_IMPORT.equals(direct)) return new Reply(SOCIAL, direct);

        String previous = lastSubject(history, teacher);
        boolean student = List.of(LOOKUP, FOUND, EDIT, "Sinh viên", "Nhập sinh viên", "Tra cứu MSSV").contains(previous);
        if (q.matches("(minh |chung ta |toi va ban )?(da |vua )?(noi chuyen ve nhung gi|hoi nhung gi|hoi gi truoc do|trao doi nhung gi)|tom tat (cuoc tro chuyen|doan chat|noi dung vua roi)")) {
            var subjects = history.reversed().stream().filter(t -> allowed(t, teacher))
                    .filter(t -> !List.of(SOCIAL, CONFIRM, RECALL, PERSONAL, OTHER, UNKNOWN).contains(t))
                    .distinct().toList();
            return new Reply(RECALL, subjects.isEmpty()
                    ? "Mình chưa có chủ đề AFace nào để tóm tắt trong phiên này."
                    : "Các chủ đề mình vừa trao đổi gồm " + String.join(", ", subjects) + ". Bạn muốn quay lại phần nào?");
        }
        if (q.matches(".*\\b((minh|toi|anh|em|ta) (moi |vua |da |vua moi )?(noi|hoi|nhan) (cai )?gi|cau (hoi )?(vua roi|truoc)|nhac lai cau hoi|ban (co )?nho (minh|toi) (noi|hoi) gi)\\b.*")) {
            String last = history.stream().filter(t -> !RECALL.equals(t) && allowed(t, teacher)).findFirst().orElse("");
            String summary = switch (last) {
                case "" -> "Mình chưa có ngữ cảnh trước đó trong phiên này. Bạn muốn hỏi về phần nào của AFace?";
                case CONFIRM -> "Bạn vừa hỏi lại để xác nhận." + (previous.isEmpty() ? "" : " Trước đó mình đang nói về " + previous + ".");
                case PERSONAL, OTHER -> "Mình không lưu nội dung chi tiết của câu hỏi riêng tư hoặc ngoài phạm vi AFace.";
                case SOCIAL -> "Mình và bạn vừa trò chuyện một chút." + (previous.isEmpty() ? "" : " Chủ đề trước đó là " + previous + ".");
                default -> "Bạn vừa hỏi về " + last + ".";
            };
            return new Reply(RECALL, summary);
        }
        if (q.matches("(ban |em |sao ban )?(tra loi|phan hoi|rep) (nhanh|hay|tot|gioi)( the| vay| qua| qua nhi| the nhi| ghe| that| z)?"))
            return new Reply(SOCIAL, "Cảm ơn bạn! Những câu quen thuộc mình có thể trả lời ngay từ hướng dẫn AFace.");
        if (q.matches("(that|dung|chac|the|vay|thi ra la) (sao|a|ha|khong|khong day|chu|vay)( ban| nhi)?|that khong vay|ban chac khong")) {
            if (CONTACT.equals(previous))
                return new Reply(CONFIRM, "Đúng vậy, mình chưa có số hỗ trợ chính thức để xác nhận. Bạn đang gặp lỗi gì? Mình có thể hướng dẫn ngay tại đây.");
            if (previous.isEmpty()) return new Reply(CONFIRM,"Bạn muốn mình xác nhận lại phần nào của AFace?");
            if (PERSONAL.equals(previous) || OTHER.equals(previous)) return new Reply(CONFIRM, AssistantGuide.SCOPE);
            return new Reply(CONFIRM,"Bạn muốn kiểm tra lại phần nào về " + previous + "? Mình có thể nhắc lại các bước hoặc giải thích kỹ hơn.");
        }
        if (contains(q,"co chuc nang gi|co nhung chuc nang gi|cac chuc nang|tinh nang gi|co the lam gi trong aface|aface lam duoc gi|chuc nang cua aface")
                && (contains(q,"aface|ung dung|he thong") || q.matches("(vay |the |no |app )?(co )?(nhung |cac )?(chuc nang|tinh nang) (gi|nao)( vay| the| nhi)?")))
            return new Reply(FEATURES, features(teacher));
        if (AssistantGuide.ABOUT.equals(direct)) return new Reply(OVERVIEW, direct);
        if (!teacher && contains(q, "man hinh admin tong quan|man hinh tong quan|o trang tong quan|dang o tong quan"))
            return new Reply(DASHBOARD, "Từ Tổng quan, bạn có thể mở Sinh viên để tìm hoặc sửa hồ sơ, Nhập dữ liệu để thêm danh sách Excel, hoặc Giám sát điểm danh để xem kết quả. Bạn muốn làm việc nào?");
        if (contains(q,"xoa|sua|doi thong tin|cap nhat thong tin|chinh sua|doi cho minh")
                && (contains(q,"sinh vien|mssv") || (student && !contains(q,"lop hoc phan|giang vien|phong hoc"))))
            return new Reply(EDIT,edit(teacher));
        if (q.matches("(vay |the |roi |cho (minh|toi) )?(nhieu thong tin hon|them thong tin|chi tiet hon|chi tiet|o dau|mo o dau|vao dau|bat dau tu dau|lam the nao vay|lam sao vay|cu the hon|noi ro hon|ky hon|giai thich them|xem them|nhac lai|lam the nao|lam sao|lam nhu nao|kieu gi|tiep theo|roi sao|tiep tuc|huong dan tung buoc)( nua| di| voi| nhe| nhi| duoc khong)?")) {
            if (DASHBOARD.equals(previous)) return new Reply(DASHBOARD, "Nếu muốn thêm sinh viên, chọn Nhập dữ liệu trong thanh bên. Nếu muốn sửa hồ sơ có sẵn, mở Sinh viên và tìm theo MSSV.");
            if (LOOKUP.equals(previous) || FOUND.equals(previous)) return lookupDetails(previous, teacher);
            if (EDIT.equals(previous)) return new Reply(EDIT,edit(teacher));
            if (OVERVIEW.equals(previous) || FEATURES.equals(previous)) return new Reply(FEATURES,features(teacher));
            if (CONTACT.equals(previous)) return new Reply(CONTACT,AssistantGuide.CONTACT);
            if ("Nhập sinh viên".equals(previous) && !teacher)
                return guide(AssistantGuide.byTitle("Mẫu Excel sinh viên",false).orElseThrow());
            return AssistantGuide.byTitle(previous,teacher).map(AssistantDialogue::guide)
                    .orElseGet(() -> unknown(true));
        }
        if (q.matches("(minh |toi |em |anh )?(thu roi |lam roi )?(van )?(khong duoc|bi loi|khong thay|ko dc|khong hieu|k dc)( a| roi| ban oi)?")) {
            String step = switch (previous) {
                case "Camera", "Quét mặt" -> "Camera không mở lên, màn hình đen hay đã thấy mặt nhưng không khớp? Bạn đang dùng trình duyệt hay Desktop?";
                case "Quét QR", "Điểm danh của sinh viên" -> "Ứng dụng báo mã hết hạn hay đã chuyển sang bước quét mặt? Nếu mã hết hạn, hãy quét QR hiện tại của đúng buổi học.";
                case "Nhập sinh viên", "Mẫu Excel sinh viên" -> "Bạn đang nhập theo lớp hành chính hay lớp học phần? Hãy gửi tên cột báo lỗi, không cần gửi dữ liệu của sinh viên.";
                case "Vị trí" -> "Máy đang báo chưa cấp quyền vị trí hay báo ngoài phạm vi phòng học?";
                case "Đăng nhập" -> "Bạn thấy thông báo sai thông tin đăng nhập hay lỗi kết nối máy chủ? Đừng gửi mật khẩu vào đây.";
                default -> null;
            };
            if (step != null) return new Reply(previous, step);
        }
        if (AssistantGuide.CLARIFY.equals(direct)) return unknown(true);
        if (direct != null) return new Reply(SOCIAL, direct);
        return null;
    }
}
