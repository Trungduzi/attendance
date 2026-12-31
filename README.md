# AFace Attendance

AFace dùng để điểm danh trong lớp học. Giảng viên mở buổi điểm danh và hiển thị mã QR. Sinh viên quét mã, xác nhận vị trí và nhìn vào camera để xác thực khuôn mặt. Giảng viên có thể xem kết quả ngay trong buổi học và xuất danh sách ra Excel.

## Cài AFace trên Windows

Nếu đã có file **AFace-Attendance-Setup.exe**, bạn có thể cài và dùng ngay trên Windows 64-bit. Máy chỉ cần có kết nối Internet. Bộ cài đã có sẵn mọi thứ để mở ứng dụng.

1. Nhấp đúp vào **AFace-Attendance-Setup.exe**.
2. Giữ nguyên nơi cài đặt hoặc bấm **Chọn thư mục…** để chọn chỗ khác, rồi bấm **Cài đặt**.
3. Cài xong, AFace sẽ tự mở. Lần sau, bạn có thể mở từ biểu tượng **AFace Attendance** trên màn hình Desktop hoặc tìm tên ứng dụng trong menu Start.
4. Nếu đã thấy màn hình đăng nhập, dùng tài khoản được cấp để đăng nhập. Nếu ứng dụng hỏi địa chỉ máy chủ, nhập địa chỉ bên dưới rồi bấm **Lưu và kết nối**.

```text
https://aface.intern.id.vn
```

**Muốn đổi máy chủ?** Trong cửa sổ AFace, giữ **Ctrl** rồi nhấn phím **dấu phẩy (,)**. Nhập địa chỉ mới và bấm **Lưu và kết nối**. Chỉ nhập đến phần tên miền hoặc cổng, bỏ đuôi `/api` nếu có.

Máy chủ của nhóm đã chạy sẵn dịch vụ nhận diện khuôn mặt và Chatbot AI dùng Qwen qua Ollama. Bạn có thể dùng các chức năng này theo quyền của tài khoản mà không cần tải mô hình về máy.

**Khi có bản mới**, thoát AFace, mở file cài đặt mới rồi bấm **Cập nhật**. Ứng dụng vẫn dùng địa chỉ máy chủ bạn đã chọn trước đó.

## Mở ứng dụng Desktop từ mã nguồn

Nếu bạn vừa tải mã nguồn từ GitHub và không thấy file `.exe`, hãy bắt đầu ở đây. Bạn cần Windows 64-bit, Node.js 22 và Internet để tải thư viện lần đầu.

Mở thư mục dự án trong VS Code. Ở thư mục này bạn sẽ thấy `aface-desktop`, `backend`, `ai-service`, `frontend` và `docker-compose.yml`. Chọn **Terminal → New Terminal**, mở PowerShell rồi chạy lần lượt từng dòng.

```powershell
cd aface-desktop
npm.cmd ci
npm.cmd run desktop
```

Dòng đầu đưa bạn vào thư mục ứng dụng. Dòng thứ hai tải các thư viện cần dùng. Dòng cuối biên dịch giao diện và mở AFace trong cửa sổ Electron. Lần đầu có thể mất vài phút vì máy cần tải thêm Electron từ GitHub.

Nếu ứng dụng hỏi địa chỉ máy chủ, nhập `https://aface.intern.id.vn`. Bạn cũng có thể tạo file `.env` ngay trong thư mục `aface-desktop` trước khi chạy lần đầu.

```dotenv
AFACE_SERVER=https://aface.intern.id.vn
```

### Lần sau mở lại thế nào?

Trong thư mục `aface-desktop`, chạy `npm.cmd start` để mở lại bản đã biên dịch. Nếu vừa sửa giao diện, chạy `npm.cmd run desktop` để thấy thay đổi. Chỉ cần chạy lại `npm.cmd ci` khi thư viện của dự án thay đổi.

Nếu bạn chạy `npm.cmd run dev` và thấy giao diện mở trong trình duyệt, hãy quay lại terminal, nhấn **Ctrl+C** rồi chạy `npm.cmd run desktop`.

### Tạo bộ cài để gửi cho máy khác

Mở thử ứng dụng và kiểm tra xem bạn đã chọn đúng máy chủ chưa. Nếu gửi cho người khác dùng online, hãy chọn `https://aface.intern.id.vn`. Địa chỉ `127.0.0.1` trên máy người nhận sẽ trỏ về chính máy của họ.

Máy tạo bộ cài cần có trình biên dịch C# của .NET Framework 4.x. Từ thư mục `aface-desktop`, chạy lệnh sau.

```powershell
npm.cmd run package:win
```

Khi chạy xong, mở thư mục `release` và gửi **AFace-Attendance-Setup.exe**. Người nhận chỉ cần file này và có thể làm theo mục đầu tiên.

Nếu muốn chép ứng dụng vào USB để chạy trực tiếp, dùng `npm.cmd run package:portable`. Chép **cả thư mục** `release/build-…-portable` sang USB rồi mở `AFace Attendance.exe` bên trong.

## Chạy thử trên máy cá nhân để dự phòng khi demo

Bạn có thể chạy máy chủ ngay trên máy tính đang mở AFace. Hãy chuẩn bị khi còn Internet vì lần đầu Docker cần tải các thành phần của dự án và mô hình nhận diện khuôn mặt.

### 1. Khởi động máy chủ

Mở Docker Desktop và đợi Docker chạy xong. Mở một terminal PowerShell mới tại thư mục có `docker-compose.yml`. Nếu đang ở `aface-desktop`, gõ `cd ..` để quay ra ngoài.

```powershell
docker compose up -d --build backend
docker compose ps
docker compose logs -f ai-service backend
```

Docker sẽ khởi động PostgreSQL, Redis, dịch vụ nhận diện khuôn mặt và backend. Lần đầu, dịch vụ nhận diện cần tải mô hình `buffalo_l`. Khi thấy dòng `Started AttendanceApplication`, nhấn **Ctrl+C** để ngừng xem log. Các dịch vụ vẫn chạy.

Để kiểm tra, mở [backend](http://127.0.0.1:8081/api/health) và [dịch vụ nhận diện khuôn mặt](http://127.0.0.1:8001/health) trong trình duyệt. Backend trả về `status` là `ok`. Khi các mô hình đã sẵn sàng, `model_loaded`, `liveness_loaded` và `temporal_model_enabled` đều có giá trị `true`.

### 2. Đăng nhập trên Desktop

Mở AFace, nhấn **Ctrl + ,**, nhập `http://127.0.0.1:8081` rồi bấm **Lưu và kết nối**. Nếu bạn tự chạy Spring Boot bên ngoài Docker với cổng mặc định, dùng `http://127.0.0.1:8080`.

Lần đầu tạo cơ sở dữ liệu trên máy, bạn có thể đăng nhập bằng các tài khoản mẫu sau.

| Vai trò | Tên đăng nhập | Mật khẩu ban đầu |
| --- | --- | --- |
| Quản trị viên | `admin` | `123456` |
| Giảng viên | `teacher01` | `123456` |
| Sinh viên | `sv001` | `123456` |

**Lớp học và hồ sơ trên VPS sẽ không tự chuyển về máy.** Trước buổi demo, hãy tạo lớp, xếp lịch, đăng ký khuôn mặt cho sinh viên mẫu và thử điểm danh một lượt. Nếu định demo khi mất mạng, nên ngắt Internet và thử lại ngay trên máy sẽ dùng hôm đó.

### 3. Dừng và mở lại

Khi dùng xong, chạy `docker compose stop`. Lần sau, mở Docker Desktop rồi chạy `docker compose up -d backend` tại thư mục gốc. Dữ liệu đã nhập vẫn còn trong Docker. Tránh chạy `docker compose down -v` vì lệnh này xóa cả dữ liệu trong các volume của dự án.

Để quay lại máy chủ của nhóm, nhấn **Ctrl + ,** trong AFace và đổi địa chỉ về `https://aface.intern.id.vn`.

### Nếu muốn dùng cả Chatbot AI trên máy cá nhân

Bạn có thể quét khuôn mặt khi chưa cài Ollama. Chỉ cần làm thêm phần này nếu muốn trò chuyện với Qwen khi đang dùng backend trên máy cá nhân.

Cài và mở Ollama trên Windows. Trong PowerShell, chạy `ollama pull qwen3:1.7b` để tải mô hình. Sau đó tạo file `compose.ollama.local.yml` cạnh `docker-compose.yml` và dán nội dung sau.

```yaml
services:
  backend:
    environment:
      APP_ASSISTANT_BASE_URL: http://host.docker.internal:11434/v1
      APP_ASSISTANT_MODEL: qwen3:1.7b
```

Chạy hai lệnh dưới đây để áp dụng cấu hình và xem backend có kết nối được với Ollama hay chưa.

```powershell
docker compose -f docker-compose.yml -f compose.ollama.local.yml up -d backend
docker compose exec backend curl -f http://host.docker.internal:11434/v1/models
```

Nếu kết quả có `qwen3:1.7b`, mở lại khung chat và thử hỏi “AFace có những chức năng gì?”. Nếu kết nối thất bại, kiểm tra Ollama đang chạy và Docker Desktop có thể truy cập cổng `11434` trên Windows. Những lần sau, dùng lại lệnh đầu tiên có cả hai file `-f` để giữ cấu hình chatbot.

## Chạy bản Web

Nếu chỉ dùng Desktop, bạn có thể bỏ qua phần này. Để chạy cả giao diện Web, mở PowerShell ở thư mục gốc, chạy `docker compose up -d --build` rồi truy cập [http://localhost:3001](http://localhost:3001).

Khi cần sửa giao diện Web, giữ backend đang chạy và mở terminal mới tại thư mục gốc.

```powershell
cd frontend
npm.cmd ci
$env:API_PROXY_TARGET = "http://127.0.0.1:8081"
npm.cmd run dev
```

Mở [http://localhost:3000](http://localhost:3000) hoặc địa chỉ Vite in trong terminal. Nếu chạy Spring Boot trực tiếp, thay `8081` bằng cổng của Spring Boot.

## Khi gặp lỗi

| Hiện tượng | Cách xử lý |
| --- | --- |
| npm báo thiếu `package.json` | Gõ `pwd` để xem đang ở đâu. Khi chạy Desktop, đường dẫn phải kết thúc bằng `aface-desktop`. |
| Ứng dụng báo không kết nối được máy chủ | Mở [trang kiểm tra API online](https://aface.intern.id.vn/api/health). Nếu trang trả về `ok`, nhấn **Ctrl + ,** trong AFace và kiểm tra lại địa chỉ. |
| Mở địa chỉ máy chủ trong trình duyệt thấy `404` | Thử đường dẫn `/api/health`. Địa chỉ gốc của API không có trang đăng nhập. |
| Đã sửa `.env` trong mã nguồn nhưng bản cài vẫn vào máy chủ cũ | Mở chính bản đã cài và đổi máy chủ bằng **Ctrl + ,**. Hai bản lưu địa chỉ riêng. |
| Camera không mở hoặc không lấy được vị trí | Kiểm tra quyền camera và vị trí trong phần cài đặt Windows. Tắt các ứng dụng khác đang dùng camera rồi thử lại. |

## Kiểm thử khi sửa mã nguồn

Mở terminal trong thư mục tương ứng rồi chạy lệnh cần dùng.

| Thư mục | Lệnh | Nội dung kiểm tra |
| --- | --- | --- |
| `aface-desktop` | `npm.cmd run check:server` | Kết nối tới máy chủ đã lưu trong `.env` |
| `aface-desktop` | `npm.cmd run smoke` | Mở thử ứng dụng với dữ liệu mô phỏng |
| `aface-desktop` | `npm.cmd run test:network` | Kết nối mạng qua Electron |
| `aface-desktop` hoặc `frontend` | `npm.cmd test -- --runInBand` | Giao diện và các chức năng có bài kiểm thử Jest |
| `backend` | `.\gradlew.bat test` | Backend với JDK 21 |
| `ai-service` | `python -m unittest discover -s tests` | Dịch vụ AI sau khi cài thư viện trong `requirements.txt` bằng Python 3.11 |
