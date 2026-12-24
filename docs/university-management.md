# Quản lý đào tạo và điểm danh theo mô hình đại học

## Phân biệt các khái niệm

| Thành phần | Ý nghĩa | Ví dụ |
| --- | --- | --- |
| Khóa sinh viên | Khóa tuyển sinh trên hồ sơ | K20 |
| Lớp hành chính | Nhóm sinh viên theo lớp và khóa | AT20A |
| Học phần | Môn trong danh mục, dùng lại qua các năm | AT101 — An toàn thông tin |
| Năm học / học kỳ | Đợt tổ chức giảng dạy, có ngày bắt đầu và kết thúc | 2026–2027 / Học kỳ 1 |
| Lớp học phần | Một lần mở học phần trong một học kỳ | AT101-01 |
| Đăng ký học | Liên kết MSSV với lớp học phần; lần đầu, học lại hoặc cải thiện | Một MSSV có nhiều đăng ký |
| Buổi học / phiên điểm danh | Lịch của lớp và kết quả của buổi | Ngày học, tiết, phòng |

```mermaid
flowchart TD
  Y[Năm học] --> T[Học kỳ / đợt học]
  T --> C[Lớp học phần]
  M[Danh mục học phần] --> C
  G[Giảng viên] --> C
  H[Lớp hành chính + khóa] --> S[Hồ sơ sinh viên / MSSV]
  S --> E[Đăng ký học lần đầu / học lại / cải thiện]
  C --> E
  C --> L[Buổi học]
  L --> P[Phiên điểm danh]
  P --> R[Kết quả từng sinh viên]
  R --> A[Điều chỉnh có lý do và người thực hiện]
```

## Quy trình admin

1. **Năm học & học kỳ:** tạo các học kỳ, học hè hoặc đợt bổ sung. Có thể sửa tên
   và ngày khi chưa khóa; khoảng ngày mới phải bao phủ lịch học đã có.
2. **Lớp học phần:** mở lớp, chọn học phần và giảng viên, đặt sức chứa và ngưỡng
   cảnh báo. Hai học kỳ được dùng cùng mã lớp nhưng có UUID riêng và lịch sử riêng.
3. **Sinh viên:** nhập hồ sơ sinh viên một lần. Lớp hành chính và khóa được tổng hợp
   từ hồ sơ, không phải danh sách dùng chung để điểm danh mọi môn.
4. **Đăng ký:** thêm MSSV tại lớp, hoặc đồng bộ Excel theo đúng học kỳ. Chọn loại
   học lần đầu, học lại hoặc cải thiện. Học lại không tạo MSSV mới.
5. **Thời khóa biểu:** chọn đúng học kỳ trước khi tải Excel. Mã lớp được đối chiếu
   trong học kỳ đó; ngày học ngoài học kỳ bị từ chối.
   Trong **Khung giờ ca học**, có thể nhập nhiều ca từ Excel hoặc chọn **Chỉnh sửa**
   cạnh một ca ở **Khung giờ đang áp dụng**. Sửa giờ bắt đầu và giờ kết thúc rồi
   chọn **Lưu thay đổi**. Hệ thống kiểm tra giờ chồng lấn và đồng bộ các buổi có
   cùng cặp tiết, kể cả lịch đã nhập trước đó. Phiên điểm danh thông thường đang
   mở sẽ theo giờ kết thúc mới. Nếu giờ này đã qua, hệ thống sẽ tự chốt.
6. **Giám sát điểm danh:** lọc theo năm, kỳ, giảng viên, khóa hoặc tình trạng.
   Mở từng lớp để xem sĩ số, buổi học, bảng tổng hợp và lịch sử điều chỉnh.
   Hệ thống tự mở trước giờ học 30 phút và tự chốt khi hết ca theo giờ Việt Nam,
   kể cả khi giảng viên đã rời trang. Ví dụ, ca 12:30–14:55 ngừng nhận điểm danh
   từ 14:55. Phiên mở lại trong giờ học cũng chốt chậm nhất khi hết ca. Nếu được
   phép mở lại sau giờ học, phiên đó áp dụng thời lượng mở lại do admin cấu hình.
7. Với **buổi bị bỏ sót** trước hôm nay và chưa có phiên, chọn **Điểm danh bổ sung**.
   Hệ thống mặc định **Có mặt** cho toàn bộ sinh viên đang đăng ký lớp tại thời điểm
   mở biên bản. Đối chiếu với danh sách thực tế, tìm theo tên (có hoặc không dấu)
   hoặc MSSV và chọn **Đi muộn** hoặc **Vắng** cho từng người. Ghi lý do và xác nhận
   trước khi chốt. Hệ thống lưu cả danh sách, kể cả những dòng đang bị ẩn do tìm kiếm.
8. **Đổi giảng viên** trong **Thiết lập lớp**. Các buổi chưa bắt đầu và chưa có
   phiên điểm danh theo phân công mới. Các buổi đã bắt đầu hoặc đã có phiên vẫn
   ghi nhận giảng viên trước khi bàn giao. Nhật ký lớp ghi lại các lần đổi người dạy.
9. **Kết thúc lớp** khi đã dạy xong. Cần đóng các phiên điểm danh đang mở trước.
   Khi lớp đã kết thúc hoặc học kỳ đã khóa, admin vẫn xem được lịch sử nhưng không
   thể sửa thiết lập hay thêm buổi. Chọn **Mở lại lớp** nếu cần dạy tiếp trong kỳ
   đang mở. Các lớp lưu trữ từ trước cũng dùng thao tác này.

## Giữ đúng lịch sử

- Từ phiên bản cơ sở dữ liệu V26, khi bàn giao lớp, hệ thống lưu mã định danh và
  tên giảng viên của từng buổi đã diễn ra, kể cả trường hợp chưa phân công.
  Các lần bàn giao sau không ghi đè thông tin này. Các lần đổi người dạy trước V26
  không có đủ dữ liệu để tự động khôi phục giảng viên từng buổi.

- Sĩ số lấy từ đăng ký `ACTIVE`; rút đăng ký chuyển sang `WITHDRAWN`, giữ hồ sơ,
  lý do và thời điểm. Có thể đăng ký lại mà không xóa lịch sử cũ.
- Không sửa danh sách khi lớp đang có phiên mở. Kiểm tra sức chứa được thực hiện
  trong giao dịch khóa lớp để tránh hai thao tác cùng làm vượt sĩ số.
- Khi đóng phiên lần đầu, lưu các trường hợp vắng và đóng băng danh sách bằng
  `roster_frozen`. Mở lại phiên vẫn dùng danh sách cũ, kể cả sau khi sĩ số thay đổi.
- Bảng tổng hợp chọn một phiên hiệu lực cho mỗi buổi. Phiên đang mở là kết quả
  tạm thời, không đi vào tỷ lệ vắng đã chốt.
- Tỷ lệ vắng = số kết quả `ABSENT` / số kết quả đã chốt `PRESENT`, `LATE`, `ABSENT`
  của chính sinh viên. Trạng thái `RETRY` chưa được coi là kết luận vắng.
- Dấu “—” là chưa có kết quả hoặc không nằm trong danh sách buổi đó. Không dùng
  dấu này để suy ra vắng. Buổi chưa mở được theo dõi riêng để admin xử lý.
- Ngưỡng cảnh báo mặc định 20%, có thể đổi cho từng lớp; đây là cảnh báo vận hành,
  không phải kết luận cấm thi hay quy chế chung của trường.
- Sửa kết quả cần lý do; lưu người thực hiện, trạng thái trước/sau và thời gian.
  Biên bản nhập tay không tạo ảnh khuôn mặt, GPS hay giờ quét giả.
- Cơ sở dữ liệu chặn xóa sinh viên/lịch/lớp nếu việc đó làm mất lịch sử điểm danh.

## Dữ liệu đang có và phạm vi

Migration `V15__university_management.sql` bổ sung dữ liệu, không đoán năm học của
những lớp đã tồn tại. Các lớp này nằm trong **Chưa phân kỳ**. Admin tạo học kỳ rồi
gán lớp cũ vào kỳ có khoảng ngày bao phủ lịch học của lớp. Import không truyền
`termId` vẫn chỉ đối chiếu nhóm dữ liệu cũ; không tìm lớp cùng mã ở kỳ khác.

Năm học hiện là nhãn trên học kỳ; lớp hành chính/khóa được tổng hợp từ hồ sơ sinh viên.
Chức năng này quản lý tổ chức lớp và điểm danh, chưa thay cho hệ thống đào tạo đầy đủ
về chương trình học, tín chỉ, học phí, khoa/ngành và điều kiện xét tốt nghiệp.

Danh sách lớp phân trang phía máy chủ (25 dòng mặc định, tối đa 100); danh sách
sinh viên trong lớp 50 dòng. Excel lớp hỗ trợ tối đa 10.000 sinh viên. Lịch sử trên
giao diện hiển thị 200 sự kiện gần nhất; dữ liệu audit trong cơ sở dữ liệu vẫn được giữ.

## Kiểm tra

- Backend: `cd backend` rồi `gradlew.bat test`.
- Frontend: `cd frontend` rồi `npm run build`, `npm run lint`, `npm test -- --runInBand`.
- Tích hợp local: `python backend/scripts/verify-university.py` từ gốc repo, sau
  khi backend đã chạy. Cần `requests` và `psycopg[binary]`.
  Script dùng fixture riêng, kiểm tra phân kỳ, học lại, sức chứa, snapshot lịch sử,
  biên bản, phân quyền, khóa học kỳ và Excel; dọn các UUID do nó tạo trong `finally`.
  Có thể đặt `AFACE_TEST_API`, `AFACE_TEST_DSN`, `AFACE_TEST_PASSWORD` cho môi trường
  phát triển khác. Không chạy script fixture trên môi trường production.
