# AFace Attendance

AFace quản lý lớp học phần, lịch học và điểm danh bằng mã QR kết hợp vị trí, nhận diện khuôn mặt và kiểm tra giả mạo. Giảng viên có thể theo dõi phiên, xét đơn và xuất báo cáo. Chatbot AI trả lời theo vai trò và hỗ trợ tra cứu sinh viên.

| Mục tiêu | Bắt đầu từ đâu |
| --- | --- |
| Mở ứng dụng Windows từ mã nguồn, dùng máy chủ có sẵn | [Chạy Desktop](#desktop) |
| Chuẩn bị máy chủ trên máy cá nhân để demo | [Chạy local](#local) |
| Tạo bộ cài hoặc bản chạy trực tiếp | [Đóng gói Desktop](#package) |
| Chạy giao diện trên trình duyệt | [Chạy Web](#web) |

Các lệnh bên dưới dùng **PowerShell**. Mỗi phần bắt đầu tại thư mục gốc của repo, nơi có `docker-compose.yml`. Có thể mở thư mục đó trong VS Code rồi chọn **Terminal → New Terminal**. Nếu đang ở trong `aface-desktop` hoặc `frontend`, chạy `cd ..` để trở về thư mục gốc.

<a id="desktop"></a>
## 1. Chạy Desktop trên Windows

Cần Windows x64, Node.js 22 x64 và npm. Khi dùng máy chủ của nhóm, máy chạy Desktop chỉ cần kết nối mạng. Có thể bỏ qua bước cài Docker, Java và Python.

### Lần đầu chạy từ mã nguồn

```powershell
cd aface-desktop
node -v
npm.cmd ci
npm.cmd run desktop
```

- `cd aface-desktop` chuyển vào thư mục có `package.json` của Desktop. `node -v` hiển thị phiên bản Node.js.
- `npm.cmd ci` cài đúng các thư viện đã khóa trong `package-lock.json`. Chạy lại khi tệp khóa thay đổi.
- `npm.cmd run desktop` kiểm tra TypeScript, biên dịch giao diện React vào `dist` rồi mở Electron. Lần đầu, chương trình tìm Electron 35.7.5 trong bộ nhớ đệm hoặc tải từ GitHub, kiểm tra tệp và giải nén vào `.runtime`.

Nếu chưa có cấu hình, ứng dụng mở cửa sổ **Cấu hình máy chủ**. Nhập một địa chỉ trong bảng rồi lưu. Để đổi sau này, nhấn **Ctrl + ,** trong ứng dụng.

| Máy chủ | Địa chỉ nhập trong Desktop | Kiểm tra kết nối |
| --- | --- | --- |
| Máy chủ của nhóm | `https://aface.intern.id.vn` | [API online](https://aface.intern.id.vn/api/health) |
| Docker Compose trên cùng máy | `http://127.0.0.1:8081` | [API local](http://127.0.0.1:8081/api/health) |
| Spring Boot chạy trực tiếp với cổng mặc định | `http://127.0.0.1:8080` | [API cổng 8080](http://127.0.0.1:8080/api/health) |

Chỉ nhập giao thức, tên máy và cổng nếu có. Bỏ phần `/api`, `/login` và `/ws`. Desktop tự thêm đường dẫn. Máy chủ từ xa cần HTTPS. Địa chỉ `127.0.0.1` luôn chỉ máy đang mở ứng dụng.

### Cấu hình bằng tệp và chạy lại

Khi chạy từ mã nguồn, địa chỉ được lưu ở `aface-desktop/.env`. Nếu muốn cấu hình trước khi mở ứng dụng, tạo tệp này với một dòng như sau.

```dotenv
AFACE_SERVER=https://aface.intern.id.vn
```

Trong thư mục `aface-desktop`, dùng các lệnh sau tùy mục đích.

| Lệnh | Tác dụng |
| --- | --- |
| `npm.cmd run check:server` | Đọc `.env` và gọi `/api/health` qua Electron. Khi thành công sẽ in `AFace API OK`. |
| `npm.cmd start` | Mở lại giao diện đã build trong `dist`. |
| `npm.cmd run desktop` | Build lại và mở app sau khi sửa mã nguồn. |
| `npm.cmd run dev` | Mở Vite để phát triển giao diện trong trình duyệt. Các chức năng gắn với Electron cần thử bằng `run desktop`. |

<a id="local"></a>
## 2. Chạy local bằng Docker Compose

Cài Docker Desktop có Compose v2 và mở Docker Desktop. Từ thư mục gốc, chạy lần lượt các lệnh sau.

```powershell
docker compose config --quiet
docker compose up -d --build backend
docker compose ps
docker compose logs -f ai-service backend
```

Lệnh đầu kiểm tra cấu hình. Lệnh thứ hai build và khởi động backend cùng PostgreSQL, Redis và AI Service. `-d` cho các container chạy nền. Lần đầu AI Service tải mô hình `buffalo_l`, vì vậy cần Internet. Đợi backend báo `Started AttendanceApplication`. Nhấn **Ctrl+C** để thoát màn hình xem log, các dịch vụ vẫn chạy.

```powershell
curl.exe http://127.0.0.1:8081/api/health
curl.exe http://127.0.0.1:8001/health
```

API cần trả `data.status` bằng `ok`. AI Service cần báo `model_loaded`, `liveness_loaded` và `temporal_model_enabled` đều bằng `true`. Sau đó mở Desktop, nhấn **Ctrl + ,** và chọn `http://127.0.0.1:8081`.

**Tài khoản thử trên cơ sở dữ liệu local mới** do `DataSeeder` tạo gồm `admin`, `teacher01` và `sv001`, cùng mật khẩu ban đầu `123456`. Dùng dữ liệu mẫu trên máy phát triển. Không đưa cấu hình mặc định này lên máy chủ công khai.

**Trước buổi demo**, chạy thử một lượt đăng nhập, kiểm tra camera và tạo lớp, lịch, hồ sơ khuôn mặt trên local. Dữ liệu local tách biệt với máy chủ của nhóm. Nếu mạng gặp sự cố, mở Docker Desktop, chạy `docker compose up -d backend` rồi đổi địa chỉ trong ứng dụng và đăng nhập lại.

Để dừng, chạy `docker compose stop`. Lệnh `docker compose down` gỡ container và mạng của dự án nhưng vẫn giữ các volume. Tránh thêm `-v` nếu còn cần dữ liệu.

### Chatbot AI và nhận diện khuôn mặt

AI Service xử lý ảnh và video. Chatbot AI gọi mô hình ngôn ngữ qua API tương thích OpenAI. Redis giữ ngữ cảnh hội thoại khi bật. Compose mặc định chưa khởi động Ollama.

Nếu muốn thử Qwen trên Docker Desktop, có thể chạy Ollama trên Windows, tải mô hình bằng `ollama pull qwen3:1.7b` và bảo đảm container backend truy cập được dịch vụ trên máy chủ. Tạo `compose.ollama.local.yml` ở gốc repo với nội dung sau.

```yaml
services:
  backend:
    environment:
      APP_ASSISTANT_BASE_URL: http://host.docker.internal:11434/v1
      APP_ASSISTANT_MODEL: qwen3:1.7b
```

```powershell
docker compose -f docker-compose.yml -f compose.ollama.local.yml up -d backend
docker compose exec backend curl -f http://host.docker.internal:11434/v1/models
```

Nếu danh sách chưa có mô hình, kiểm tra Ollama và kết nối từ Docker tới Windows. Trong container, `127.0.0.1` chỉ chính container đó. Khi dùng cấu hình bổ sung, giữ cả hai đối số `-f` cho các lần chạy `up` tiếp theo.

<a id="package"></a>
## 3. Đóng gói Desktop

Trên máy build Windows x64, cần có PowerShell, trình biên dịch C# của .NET Framework 4.x và các thư viện đã cài bằng `npm.cmd ci`. Kiểm tra địa chỉ trong `aface-desktop/.env` trước khi đóng gói. Có thể đặt biến môi trường `AFACE_SERVER` trong PowerShell để chọn địa chỉ riêng cho lần đóng gói đó.

```powershell
cd aface-desktop
npm.cmd run package:win
```

Gửi tệp **`aface-desktop/release/AFace-Attendance-Setup.exe`** cho người dùng Windows x64. Máy người dùng đã có Electron đi kèm bộ cài. Khi cập nhật, đóng ứng dụng rồi mở bộ cài mới. Bộ cài giữ tệp `.env` của bản đã cài. Nếu vẫn vào máy chủ cũ, đổi bằng **Ctrl + ,**.

Để chạy trực tiếp, dùng `npm.cmd run package:portable` trong `aface-desktop`. Lệnh này còn tạo thư mục `release/build-…-portable`. Sao chép **cả thư mục**, rồi mở `AFace Attendance.exe` bên trong. Tệp thực thi cần các thư viện và tài nguyên đi kèm.

<a id="web"></a>
## 4. Chạy Web

Từ thư mục gốc, chạy `docker compose up -d --build` để khởi động cả năm dịch vụ rồi mở [http://localhost:3001](http://localhost:3001). Desktop chạy riêng trên Windows.

Để sửa giao diện Web và xem thay đổi ngay, khởi động backend như mục 2 rồi chạy trong một cửa sổ PowerShell khác tại gốc repo.

```powershell
cd frontend
npm.cmd ci
$env:API_PROXY_TARGET = "http://127.0.0.1:8081"
npm.cmd run dev
```

Vite mặc định mở [http://localhost:3000](http://localhost:3000) và chuyển `/api`, `/ws` tới địa chỉ trên. Nếu chạy Spring Boot trực tiếp, đổi cổng thành `8080`.

## 5. Kiểm thử và xử lý lỗi

| Thư mục | Lệnh | Phạm vi |
| --- | --- | --- |
| `aface-desktop` hoặc `frontend` | `npm.cmd test -- --runInBand` | Kiểm thử giao diện bằng Jest |
| `aface-desktop` | `npm.cmd run smoke` | Build và thử mở ứng dụng với dữ liệu mô phỏng |
| `aface-desktop` | `npm.cmd run test:network` | Kiểm tra lớp mạng của Electron |
| `backend` | `.\gradlew.bat test` | Kiểm thử Spring Boot với JDK 21 |
| `ai-service` | `python -m unittest discover -s tests` | Kiểm thử Python sau khi cài `requirements.txt` với Python 3.11 |

| Hiện tượng | Cách kiểm tra |
| --- | --- |
| npm báo thiếu `package.json` | Chạy `pwd`. Vào thư mục `aface-desktop` hoặc `frontend` trước khi chạy npm. |
| Docker báo không tìm thấy cấu hình | Trở về thư mục có `docker-compose.yml` và kiểm tra Docker Desktop đang chạy. |
| Desktop báo sai địa chỉ hoặc không kết nối | Kiểm tra cổng, bỏ phần `/api` trong cấu hình rồi chạy `npm.cmd run check:server`. |
| Không quét được khuôn mặt | Kiểm tra quyền camera và vị trí trong Windows, đóng ứng dụng đang giữ camera và kiểm tra AI Service. |
| Đổi máy chủ nhưng vẫn thấy dữ liệu cũ | Kiểm tra địa chỉ trong chính ứng dụng đang mở. Bản cài và bản chạy từ mã nguồn có tệp cấu hình riêng. |

Mã nguồn giao diện Desktop nằm trong `aface-desktop/src`. Phần tích hợp Windows, quản lý kết nối và bộ cài nằm trong `aface-desktop/desktop`. Cấu hình máy chủ, tệp `.env`, thư mục `node_modules`, `dist`, `.runtime`, `.smoke` và `release` được giữ cục bộ. Chỉ đặt địa chỉ máy chủ trong cấu hình Desktop. Khóa JWT, khóa QR và thông tin đăng nhập cơ sở dữ liệu thuộc về backend.
