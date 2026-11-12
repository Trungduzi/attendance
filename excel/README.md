# Bộ dữ liệu test import

Import theo đúng thứ tự dưới đây. Mỗi file sử dụng sheet đầu tiên.

| Thứ tự | File | Dữ liệu | Cột bắt buộc theo đúng thứ tự |
| --- | --- | --- | --- |
| 1 | `01_Sinh_vien.xlsx` | Tạo/cập nhật tài khoản sinh viên | `MSSV`, `Họ tên`, `Lớp hành chính`, `Khóa`, `Email` |
| 2 | `02_Giang_vien.xlsx` | Tạo/cập nhật giảng viên và tài khoản đăng nhập | `Mã GV`, `Họ tên`, `Email` |
| 3 | `03_Lich_hoc_theo_buoi.xlsx` | Tạo lớp học phần, phòng và các buổi học | `Mã HP`, `Tên HP`, `Lớp HP`, `Mã GV`, `Ngày`, `Tiết bắt đầu`, `Tiết kết thúc`, `Phòng` |
| 4 | `04_Dang_ky_hoc_phan.xlsx` | Gán sinh viên vào lớp học phần đã được tạo ở bước 3 | `MSSV`, `Lớp HP` |
| 5 | `05_Phong_hoc_GPS.xlsx` | Cấu hình phòng và vùng GPS | `Phòng`, `Vĩ độ`, `Kinh độ`, `Bán kính (m)` |

## Quy tắc dữ liệu

- Không đổi thứ tự cột; backend hiện đọc theo vị trí cột.
- `MSSV`, `Mã GV` và `Lớp HP` là mã liên kết chính, không dùng tên người hoặc tên môn để ghép dữ liệu.
- Nhập `02_Giang_vien.xlsx` trước. `Mã GV` cũng là tên đăng nhập của giảng viên; mật khẩu mặc định là `123456`.
- Cột `Ngày` trong file lịch dùng `yyyy-MM-dd` hoặc `dd/MM/yyyy`.
- Mỗi hàng trong `02_Lich_hoc_theo_buoi.xlsx` là **một buổi học thực tế**. Nếu trường xuất lịch theo khoảng ngày, cần tách ra thành từng ngày trước khi import (module parser lịch theo đợt sẽ được bổ sung riêng).
- Mật khẩu test mặc định của sinh viên mới là `123456`.

## Dữ liệu mặt

Import ảnh khuôn mặt tại **Nhập dữ liệu → Hồ sơ khuôn mặt** bằng ZIP. Mỗi ảnh đặt theo MSSV, ví dụ `21520001.jpg`. Không thêm hậu tố khác vào MSSV.
# Khung giờ ca học

File `06_Khung_gio_ca_hoc.xlsx` có bốn cột: Tiết bắt đầu, Tiết kết thúc, Giờ bắt đầu và Giờ kết thúc. Vào Admin → Nhập dữ liệu → Khung giờ ca học, chọn file, xem trước và xác nhận lưu. Hệ thống đồng bộ giờ cho lịch đã có và lịch nhập sau khi cả hai số tiết khớp chính xác. Lịch không khớp cần cấu hình ca tương ứng.

