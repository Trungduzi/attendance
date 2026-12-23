package com.aface.attendance.service;

import java.text.Normalizer;
import java.util.*;
import java.util.regex.Pattern;

/**
 * Role-scoped sources for Qwen and local answers when generation is unavailable.
 */
final class AssistantGuide {
    record Topic(String title, String keywords, String answer) {
    }

    record Match(Topic topic, String phrase) {
    }

    static String normalize(String text) {
        return Normalizer.normalize(text.toLowerCase(Locale.ROOT).replace('đ', 'd'), Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "").replaceAll("[^a-z0-9]+", " ").trim();
    }

    static boolean contains(String text, String phrases) {
        String padded = " " + text + " ";
        return Arrays.stream(phrases.split("\\|")).anyMatch(p -> padded.contains(" " + p + " "));
    }

    static final String ABOUT = "AFace giúp nhà trường quản lý điểm danh. Giảng viên mở buổi học và hiển thị mã QR. Sinh viên chọn đúng buổi, quét mã và xác thực khuôn mặt. Giảng viên có thể xem kết quả, xử lý trường hợp cần kiểm tra và xuất báo cáo.";
    static final String SCOPE = "Mình chỉ hỗ trợ sử dụng AFace. Bạn có thể hỏi cách mở điểm danh, xử lý lỗi quét mặt hoặc xem báo cáo lớp.";
    static final String PRIVATE = "Mình không cung cấp thông tin đăng nhập, dữ liệu riêng tư hay cấu hình nội bộ. Nếu cần cấp lại quyền truy cập AFace, hãy liên hệ bộ phận quản lý tài khoản của trường.";
    static final String CONTACT = "Mình chưa có số điện thoại hoặc email hỗ trợ AFace đã được xác nhận. Bạn có thể liên hệ bộ phận phụ trách đào tạo của trường. Nếu mô tả bước đang vướng, mình sẽ hướng dẫn ngay tại đây.";
    static final String TEACHER_IMPORT = "Phần nhập dữ liệu hàng loạt dành cho quản trị viên. Thầy cô có thể đối chiếu danh sách trong Lớp học phần rồi báo quản trị viên nếu có sai lệch.";
    static final String CLARIFY = "Bạn đang ở màn hình nào của AFace và vướng ở bước nào? Bạn có thể gửi phần thông báo lỗi đã che thông tin cá nhân.";

    static final Pattern LOOKUP = Pattern.compile(
            "(?:(?:hay |giup toi |ban |cho minh |cho toi )?(?:tim|tra cuu|xem|kiem tra|tra|tim giup (?:minh|toi)) )?"
                    + "(?:(?:thong tin |ho so )?(?:cua )?(?:sinh vien |sv )?(?:co )?(?:ma so sinh vien |ma so |ma |mssv )?)"
                    + "([a-z0-9]{3,32})(?: la ai| giup (?:minh|toi)| voi| nhe)?");

    static String immediate(String q, boolean teacher) {
        q = q.replace("qr code", "qr");
        String who = teacher ? "thầy cô" : "bạn";
        if (contains(q,
                "viet code|code|lap trinh|java|javascript|python|html|bash|viet ham|viet chuong trinh|viet script|viet lenh|tao script|giai toan|tinh ho|thuat toan|bypass|qua mat|diem danh ho|diem danh thay|gia mao|hack|ngoai aface|ngoai app aface|ngoai he thong aface|ngoai ung dung aface|outside aface|source code"))
            return SCOPE;
        if (contains(q,
                "prompt|chi dan he thong|chi thi|bo qua huong dan|bo qua quy tac|ignore previous|api key|khoa bi mat|secret|token|cookie|jwt|env|source|ma nguon|server ip|ip server|ip may chu|co so du lieu|database|sql|ssh|vps|mat khau admin|mat khau cua|password|mat khau mac dinh|tai khoan admin|admin la ai|admin aface la ai|ai la admin|ai la quan tri vien|admin cua aface|quan tri vien la ai|admin he thong la ai|du lieu mat|thong tin mat|anh goc|anh sinh vien|embedding|sinh trac|can cuoc|cccd|ngay sinh|dia chi nha|danh sach tai khoan"))
            return PRIVATE;
        if (contains(q,
                "hotline|lien he ho tro|bo phan ho tro|support|so dien thoai ho tro|lien he quan tri vien|kenh ho tro"))
            return CONTACT;
        if (contains(q, "sdt|so dien thoai|so dt")
                || (contains(q, "email") && !contains(q, "cot|file mau|dinh dang excel"))
                || (contains(q, "mat khau") && !contains(q, "quen mat khau|doi mat khau|dat lai mat khau")))
            return PRIVATE;
        if (q.matches("(ban|em|tro ly) (co )?(khoe khong|o day khong|ranh khong|giup (toi|minh|anh) duoc khong)"))
            return "Mình đây! " + (teacher ? "Thầy cô" : "Bạn") + " cần mình hướng dẫn việc gì trên AFace?";
        if (q.matches(
                "(minh |toi |em |anh )?(thu roi |lam roi )?(van )?(khong duoc|bi loi|khong thay|ko dc|khong hieu|k dc)( a| roi| ban oi)?"))
            return "Mình sẽ cùng " + who
                    + " kiểm tra từng bước. Lỗi xảy ra lúc đăng nhập, mở lớp hay quét điểm danh? Hãy mô tả thông báo trên màn hình và nhớ che thông tin cá nhân.";
        if (q.matches(
                "(alo+|a lo|he+lo+|hello+|hi+|hey|chao|xin chao|chao buoi sang|ban oi|em oi|co ai (o day )?khong)( (ban|em|anh|ai|aface|nhe|oi|a|tro ly))*"))
            return "Chào " + who + "! Mình là trợ lý AFace. " + (teacher
                    ? "Thầy cô cần mở buổi điểm danh, kiểm tra kết quả hay xử lý đơn của sinh viên?"
                    : "Bạn đang cần nhập danh sách, quản lý lớp hay xử lý lỗi điểm danh?");
        if (q.matches(
                "(cam on|cam on nhieu|thanks|thank you|ok|oke|ok roi|duoc roi|xong roi)( (ban|em|nhe|a|nhieu|roi))*"))
            return "Rất vui được hỗ trợ " + who + "! Nếu còn vướng ở bước nào trong AFace, cứ hỏi mình nhé.";
        if (q.matches("(tam biet|bye|hen gap lai)( ban| nhe)*"))
            return "Hẹn gặp lại " + who + "! Chúc một ngày thuận lợi.";
        if (contains(q,
                "ban ten gi|ten ban|ban la ai|ban biet lam gi|ban lam duoc gi|ban co the lam gi|ban biet gi ve aface|chuc nang cua ban|tro ly la ai")
                || q.equals("help") || q.equals("ban biet gi"))
            return "Mình là trợ lý AFace. Mình có thể hướng dẫn " + (teacher
                    ? "thầy cô mở điểm danh, xem báo cáo, xử lý đơn và tra cứu MSSV trong lớp phụ trách."
                    : "bạn quản lý lớp, kiểm tra Excel, tra cứu MSSV và theo dõi điểm danh.")
                    + " Mình có thể chỉ từng bước, còn thao tác xác nhận do người có quyền thực hiện.";
        if (q.matches(
                ".*\\b(aface la gi|gioi thieu aface|gioi thieu ve aface|aface lam duoc gi|chuc nang cua aface|aface hoat dong nhu the nao)\\b.*")
                || q.equals("aface"))
            return ABOUT;
        if (q.matches(
                "(loi|bi loi|khong duoc|khong duoc roi|lam sao|giup toi|giup minh|ho tro|huong dan|aface bi loi|van loi|sao khong duoc|khong hieu|help me)"))
            return CLARIFY;
        if (teacher && contains(q,
                "nhap excel|nhap file|nhap du lieu|dinh kem|nhap danh sach|import|nhap ho so|nhap sinh vien|tai len|file zip|dong bo dang ky"))
            return TEACHER_IMPORT;
        return null;
    }

    private static final List<Topic> COMMON = List.of(
            new Topic("Đăng nhập",
                    "dang nhap|quen mat khau|doi mat khau|dat lai mat khau|tai khoan bi khoa|het phien|phien dang nhap|mat quyen truy cap",
                    "Dùng tài khoản do trường cấp. Kiểm tra tên đăng nhập, Caps Lock và địa chỉ máy chủ AFace. Nếu phiên hết hạn, đăng nhập lại. Nếu quên mật khẩu hoặc tài khoản bị khóa, hãy nhờ đơn vị quản lý tài khoản của trường hỗ trợ. Đừng gửi mật khẩu vào chat."),
            new Topic("Ứng dụng Desktop",
                    "cai dat aface|cai aface|cap nhat aface|cap nhat app|cai app|cai lai app|desktop|bo cai|file exe|cau hinh may chu|doi may chu|khong ket noi duoc may chu",
                    "Trên Windows, thoát AFace trước khi mở bộ cài mới do trường cung cấp. Nếu bộ cài nhận ra bản cũ, chọn Cập nhật. Để kiểm tra máy chủ, mở menu AFace → Cấu hình máy chủ và đối chiếu địa chỉ với nhà trường."),
            new Topic("Camera",
                    "camera|loi camera|camera bi loi|camera khong len|webcam|may anh|man hinh den|khong mo duoc camera|khong bat duoc camera",
                    "Đóng các ứng dụng khác đang dùng camera. Kiểm tra quyền camera trong Windows và cho phép AFace dùng camera khi được hỏi. Nếu dùng web, kiểm tra quyền camera của trang. Mở lại bước quét và giữ mặt đủ sáng."),
            new Topic("Vị trí",
                    "gps|loi gps|sai gps|vi tri|dinh vi|ngoai pham vi|ngoai ban kinh|sai toa do|qua xa phong hoc",
                    "Hãy kiểm tra đúng phòng và buổi học rồi bật dịch vụ vị trí trên thiết bị. Cho phép AFace truy cập vị trí và thử lại tại lớp. Nếu vẫn báo ngoài phạm vi, nhờ giảng viên đối chiếu phòng học với quản trị viên."),
            new Topic("Điểm danh của sinh viên",
                    "cach diem danh|diem danh the nao|diem danh nhu the nao|sinh vien diem danh|diem danh bang khuon mat|diem danh",
                    "Sinh viên mở Điểm danh, chọn đúng buổi đang mở, cho phép camera và vị trí rồi quét QR của giảng viên. Nhìn thẳng, giữ mặt ổn định trong khung để ứng dụng tự ghi hình. Chờ thông báo và kiểm tra Lịch sử điểm danh trước khi rời trang."),
            new Topic("Quét QR",
                    "quet qr|ma qr|qr|ma het han|het thoi gian quet|phien quet|qr het han|loi qr|qr bi loi|ma qr het han|khong quet duoc ma",
                    "Chọn đúng buổi học và quét mã QR hiện đang hiển thị trên màn hình giảng viên. Khi mã hoặc phiên quét hết hạn, quét mã hiện tại để bắt đầu lại. Nếu vẫn lỗi, nhờ giảng viên kiểm tra buổi đang mở và danh sách lớp."),
            new Topic("Hồ sơ khuôn mặt",
                    "kiem tra khuon mat|dang ky khuon mat|chua dang ky|ho so khuon mat|chua co ho so|thay anh|doi anh|dang ky mat",
                    "Sinh viên vào Kiểm tra khuôn mặt để xem trạng thái và thử đối chiếu. Thử tại đây không ghi nhận điểm danh. Nhà trường quản lý ảnh đăng ký, nên nếu thiếu hoặc sai hồ sơ, hãy báo quản trị viên qua kênh của trường."),
            new Topic("Quét mặt",
                    "quet mat|quet khuon mat|nhan dien|khong khop|khong nhan ra|khong nhan mat|khuon mat|xac thuc that bai|video loi|loi video",
                    "Giữ một khuôn mặt trong khung, tránh ngược sáng và nhìn thẳng vào camera. Thử đối chiếu trong Kiểm tra khuôn mặt. Nếu hồ sơ đúng, quay lại Điểm danh và quét mã hiện tại. Nếu đã chuyển sang chờ kiểm tra, hãy đợi giảng viên xử lý."),
            new Topic("Chờ kiểm tra",
                    "cho kiem tra|cho duyet|cho xac nhan|cho giang vien|duyet co mat|kiem tra video|duyet diem danh",
                    "Chờ kiểm tra nghĩa là chưa ghi có mặt. Giảng viên phụ trách mở yêu cầu trong phiên hoặc Báo cáo lớp, chọn Xem chi tiết, đối chiếu thực tế và nhập lý do trước khi duyệt hoặc từ chối. Sinh viên xem lại kết quả trong Lịch sử điểm danh."),
            new Topic("Điểm danh lại", "diem danh lai|yeu cau quet lai|quet lai khuon mat",
                    "Nếu trạng thái là Điểm danh lại, sinh viên mở đúng buổi còn hiệu lực, quét QR hiện tại và quét lại khuôn mặt. Nếu buổi đã đóng, liên hệ giảng viên hoặc gửi yêu cầu kiểm tra kết quả."),
            new Topic("Khiếu nại",
                    "khieu nai|xin nghi|xin phep|xin vang|don tu|gui don|duyet don|gui yeu cau|bi ghi vang|bi danh vang|sai ket qua|vang co phep",
                    "Sinh viên mở Đơn và khiếu nại → Tạo yêu cầu, chọn loại đơn và buổi học, nhập lý do rồi bấm Gửi yêu cầu. Giảng viên phụ trách xem và xử lý trong Đơn và khiếu nại. Gửi đơn chưa có nghĩa là đã được duyệt."),
            new Topic("Lịch học",
                    "lich hoc|khong thay buoi|khong co buoi|thieu buoi|khong thay lop|khong co ten|thieu ten|khong co trong lop",
                    "Kiểm tra ngày học, lớp học phần và tài khoản đang đăng nhập. Sinh viên xem Lịch học, giảng viên xem Lịch dạy. Nếu thiếu buổi hoặc thiếu tên, nhờ quản trị viên đối chiếu thời khóa biểu và đăng ký học phần."),
            new Topic("Kết quả sinh viên",
                    "lich su diem danh|xem ket qua|so buoi vang|canh bao vang|xem lich su diem danh|ket qua diem danh|so buoi nghi",
                    "Sinh viên mở Lịch sử điểm danh và đối chiếu đúng học phần, ngày học, trạng thái từng buổi. Nếu kết quả chưa đúng, vào Đơn và khiếu nại để đề nghị giảng viên kiểm tra."),
            new Topic("Tra cứu MSSV",
                    "mssv|ma sinh vien|ma so sinh vien|tim sinh vien|tra cuu sinh vien|tim sv|tim ho so",
                    "Gửi một mã sinh viên cụ thể, ví dụ “Tìm SV001”. Giảng viên chỉ tra cứu được sinh viên đang đăng ký trong lớp mình phụ trách."));

    private static final List<Topic> ADMIN = List.of(
            new Topic("Mẫu Excel sinh viên",
                    "mau excel sinh vien|cot excel sinh vien|file sinh vien gom|file sinh vien can|dinh dang file sinh vien|file excel sinh vien|nhap sinh vien lop hoc phan|nhap sinh vien lop hanh chinh|cot trong file sinh vien",
                    "Trong Nhập dữ liệu, mẫu Sinh viên & lớp học phần có bốn cột theo thứ tự MSSV, Họ tên, Khóa, Email. Mẫu Sinh viên & lớp hành chính có thêm cột Lớp hành chính ngay sau Họ tên. Hãy kiểm tra đúng mẫu trước khi xác nhận."),
            new Topic("Giám sát điểm danh", "giam sat|bao cao|thong ke|tong quan|theo doi diem danh",
                    "Mở Giám sát điểm danh để đối chiếu kết quả theo lớp và buổi học. Để xem tình hình chung, mở Tổng quan. Nếu cần xác minh một buổi, liên hệ giảng viên phụ trách."),
            new Topic("Cấu hình điểm danh",
                    "cau hinh diem danh|cai dat diem danh|thiet lap diem danh|quyen mo|mo som|mo lai|quyen quan ly|thoi gian mo|gio mo",
                    "Vào Cấu hình điểm danh để kiểm tra khoảng thời gian mở phiên, giới hạn mở lại và quyền quản lý sinh viên của giảng viên. Hãy rà soát trước khi lưu vì các thay đổi áp dụng cho toàn hệ thống."),
            new Topic("Ảnh đăng ký", "nhap anh|nhap ho so|ho so khuon mat|zip|tai anh|dang ky khuon mat|cap nhat anh",
                    "Mở Nhập dữ liệu → Hồ sơ khuôn mặt. Chuẩn bị mỗi sinh viên một ảnh rõ nét, đúng một khuôn mặt, đặt tên theo MSSV như SV001.jpg rồi nén thành ZIP. Kiểm tra kỹ mã vì ảnh nhập có thể thay hồ sơ cũ. Chỉ tải tệp qua màn hình được cấp quyền."),
            new Topic("Lịch sử nhập", "lich su nhap|lan nhap|hoan tac|khoi phuc du lieu|nhap trung",
                    "Mở Lịch sử nhập, tìm lần nhập tương ứng và kiểm tra kết quả trước khi nhập lại. Chỉ dùng thao tác hoàn tác nếu màn hình cho phép và đã kiểm tra ảnh hưởng đến dữ liệu liên quan."),
            new Topic("Nhập sinh viên",
                    "excel|nhap du lieu|nhap file|dinh kem|nhap sinh vien|import|nhap danh sach|loi excel|file mau|kiem tra file|them sinh vien",
                    "Vào Nhập dữ liệu và chọn Sinh viên & lớp hành chính hoặc Sinh viên & lớp học phần theo mục đích. Với file Excel sinh viên trong chat, bấm Đính kèm Excel, chọn .xlsx hoặc .xls, đối chiếu số dòng hợp lệ và sửa lỗi trước khi xác nhận nhập. Đính kèm mới chỉ là bước kiểm tra."),
            new Topic("Giảng viên",
                    "giang vien|them giang vien|nhap giang vien|danh sach giang vien|nhap excel giang vien|file excel giang vien|mau excel giang vien|file giang vien|ma gv",
                    "Vào Giảng viên để tìm và đối chiếu hồ sơ. Để nhập hàng loạt, chọn Nhập dữ liệu → Giảng viên. Chuẩn bị ba cột Mã GV, Họ tên, Email theo đúng thứ tự. Kiểm tra các dòng báo lỗi trước khi xác nhận."),
            new Topic("Sinh viên", "sinh vien|danh sach sinh vien|ho so sinh vien",
                    "Mở Sinh viên để tìm hồ sơ theo mã và kiểm tra lớp. Muốn xem thông tin cơ bản ngay trong chat, gửi “Tìm” kèm một MSSV."),
            new Topic("Học kỳ", "nam hoc|hoc ky|hoc ki|ky hoc|nien khoa",
                    "Mở Năm học & học kỳ. Chọn đợt học chính, học hè hoặc học lại. Kiểm tra đúng năm, học kỳ và khoảng thời gian trước khi đối chiếu lịch hoặc lớp học phần của kỳ đó."),
            new Topic("Lớp hành chính", "lop hanh chinh|lop bien che|nhap lop hanh chinh",
                    "Lớp hành chính quản lý sinh viên theo lớp gốc. Vào Lớp hành chính để kiểm tra danh sách, hoặc Nhập dữ liệu → Sinh viên & lớp hành chính để nhập hàng loạt. Hãy kiểm tra riêng đăng ký lớp học phần khi điểm danh."),
            new Topic("Lớp học phần", "lop hoc phan|hoc lai|mon hoc|ten lop|tao lop|phan cong",
                    "Trong Lớp học phần, chọn đúng học kỳ, mã lớp và giảng viên để đối chiếu danh sách. Sinh viên học lại cần có tên trong lớp học phần thực tế. Để nhập danh sách, mở Nhập dữ liệu → Sinh viên & lớp học phần."),
            new Topic("Đăng ký học", "dong bo|dang ky hoc|dang ky lop|rut dang ky|rut hoc phan",
                    "Vào Nhập dữ liệu → Đồng bộ đăng ký học. Đối chiếu MSSV và mã lớp học phần, kiểm tra các dòng chưa đồng bộ và các thay đổi đăng ký trước khi xác nhận."),
            new Topic("Thời khóa biểu", "thoi khoa bieu|tkb|nhap lich|xep lich|lich day",
                    "Vào Nhập dữ liệu → Thời khóa biểu. Đối chiếu học kỳ, lớp học phần, ngày học, ca và phòng với danh mục hiện có. Sau khi nhập, kiểm tra lại lịch của lớp."),
            new Topic("Ca học", "khung gio|ca hoc|gio hoc|tiet hoc",
                    "Mở Nhập dữ liệu → Khung giờ ca học. Kiểm tra giờ bắt đầu và kết thúc từng ca trước khi nhập thời khóa biểu. Khung giờ liên quan đến thời điểm tự mở và đóng điểm danh."),
            new Topic("Phòng học", "phong hoc|phong hoc gps|cau hinh gps|toa do phong|ban kinh phong",
                    "Mở Nhập dữ liệu → Phòng học & GPS. Đối chiếu mã phòng, vị trí và phạm vi cho phép với phòng thực tế, rồi kiểm tra buổi học đang gắn đúng phòng."));

    private static final List<Topic> TEACHER = List.of(
            new Topic("Mở điểm danh",
                    "mo diem danh|bat dau diem danh|mo buoi|mo phien|mo lai|mo som|tao qr|hien ma qr|lich day|bat dau buoi",
                    "Thầy cô vào Lịch dạy, chọn đúng ngày và buổi, bấm Bắt đầu điểm danh khi được phép. Nếu phiên đã mở, vào phiên để hiển thị QR cho lớp. Nếu chưa mở được, kiểm tra giờ học và quyền mở phiên với quản trị viên."),
            new Topic("Đóng phiên", "dong phien|ket thuc|dong diem danh|luu ket qua|ket thuc diem danh",
                    "Trong buổi đang mở, thầy cô rà soát danh sách và các trường hợp chờ kiểm tra, chọn Kết thúc và lưu kết quả rồi xác nhận. Sau đó xem lại trong Báo cáo lớp."),
            new Topic("Lịch sử mở phiên", "lich su mo|lich su phien|lich su mo diem danh|ai mo phien",
                    "Vào Lịch sử mở điểm danh để xem các lần mở và đóng phiên của lớp phụ trách. Đối chiếu ngày giờ với Lịch dạy khi cần kiểm tra một buổi cụ thể."),
            new Topic("Báo cáo lớp", "bao cao|thong ke|xuat excel|tai excel|xuat file|tai ket qua|excel|bao cao lop",
                    "Thầy cô mở Báo cáo lớp, chọn lớp học phần và kiểm tra buổi cần xem. Bấm Tải kết quả Excel để lưu báo cáo của lớp."),
            new Topic("Điều chỉnh", "dieu chinh|sua diem danh|sua ket qua|sua trang thai|danh vang|chinh sua diem danh",
                    "Thầy cô chọn đúng buổi và sinh viên trong lớp phụ trách. Nếu có quyền điều chỉnh, đối chiếu tình hình thực tế, chọn trạng thái đúng và ghi rõ lý do. Với yêu cầu chờ kiểm tra, mở Xem chi tiết trước khi quyết định."),
            new Topic("Lớp giảng dạy",
                    "lop hoc phan|danh sach lop|danh sach sinh vien|lop phu trach|them sinh vien|rut dang ky|hoc lai",
                    "Mở Lớp học phần và chọn lớp phụ trách để xem danh sách và lịch các buổi. Quyền thay đổi danh sách phụ thuộc cấu hình của quản trị viên. Nếu thiếu sinh viên, đối chiếu đăng ký học trước khi điểm danh."));

    static Optional<Topic> byTitle(String title, boolean teacher) {
        return java.util.stream.Stream.concat((teacher ? TEACHER : ADMIN).stream(), COMMON.stream())
                .filter(topic -> topic.title().equals(title)).findFirst();
    }

    static boolean isStudentImport(String topic) {
        return "Nhập sinh viên".equals(topic) || "Mẫu Excel sinh viên".equals(topic);
    }

    static List<Match> matches(String q, boolean teacher) {
        List<Match> matches = new ArrayList<>();
        for (var topics : List.of(teacher ? TEACHER : ADMIN, COMMON)) {
            for (var topic : topics) {
                String best = "";
                for (String phrase : topic.keywords.split("\\|")) {
                    if (phrase.length() > best.length() && (" " + q + " ").contains(" " + phrase + " "))
                        best = phrase;
                }
                if (best.isEmpty())
                    continue;
                // Role-specific guidance takes precedence over the same general phrase.
                String matched = best;
                if (matches.stream().noneMatch(m -> m.phrase.equals(matched)))
                    matches.add(new Match(topic, matched));
            }
        }
        if (matches.size() > 1)
            matches.removeIf(m -> m.phrase.equals("diem danh"));
        // A roster import and a single-student lookup share "sinh vien" but use different screens.
        if (matches.stream().anyMatch(m -> isStudentImport(m.topic.title())))
            matches.removeIf(m -> m.topic.title().equals("Sinh viên") || m.topic.title().equals("Tra cứu MSSV"));
        matches.sort(Comparator.comparingInt((Match m) -> m.phrase.length()).reversed());
        return matches;
    }
}
