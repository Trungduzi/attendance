# AFace Attendance - Hệ thống điểm danh khuôn mặt

Monorepo gồm 3 repo: `frontend` (React+Vite), `backend` (Spring Boot 3.3 + Java 21), `ai-service` (FastAPI + InsightFace buffalo_l).

Quản lý năm học, học kỳ, lớp học lại và giám sát điểm danh: [hướng dẫn mô hình đại học](docs/university-management.md).

## 1. Yêu cầu

| Thành phần                              | Phiên bản                                   |
| --------------------------------------- | ------------------------------------------- |
| Docker Desktop                          | >= 4.x (WSL2/Hyper-V) + `docker compose` v2 |
| Node.js (chỉ khi chạy dev ngoài docker) | 22                                          |
| Java (chỉ khi chạy dev ngoài docker)    | 21                                          |
| Python (chỉ khi chạy dev ngoài docker)  | 3.11                                        |

> Khuyến nghị chạy bằng Docker để khỏi cài Postgres/Redis thủ công.

## Phát triển với Docker Compose Watch

Từ thư mục dự án, chạy lệnh sau và giữ terminal mở trong lúc sửa code (Docker Compose 2.32 trở lên).

```powershell
docker compose -f docker-compose.yml -f compose.dev.yml up --build --watch backend frontend
```

Mở frontend tại http://localhost:3001 và backend tại http://localhost:8081. Khi lưu file trong `frontend/src`, Vite cập nhật trình duyệt. Khi lưu trong `backend/src`, Compose đồng bộ source rồi khởi động lại backend để Gradle biên dịch thay đổi. Khi đổi `package.json` hoặc `package-lock.json` (dùng npm để cập nhật cả hai), Compose build lại frontend. Khi đổi cấu hình Gradle, version catalog hoặc wrapper, Compose build lại backend. Dùng Ctrl+C để kết thúc phiên phát triển.

## 2. Chạy nhanh bằng Docker (máy mới)

```powershell
# 1. Clone
git clone <repo-url>
cd aface-attendacne

# 2. Đảm bảo Docker Desktop đang chạy (icon cá voi xanh, Engine running)
docker ps

# 3. Build + chạy toàn bộ 5 services
docker compose up --build -d

# 4. Kiểm tra
docker compose ps
docker compose logs -f backend   # đợi "Started AttendanceApplication"
docker compose logs -f ai-service # đợi "buffalo_l loaded" (lần đầu tự download model ~300MB, mất 2-5 phút)
```

**Truy cập:**

| Service     | URL (host)                                                            | Container                        |
| ----------- | --------------------------------------------------------------------- | -------------------------------- |
| Frontend    | http://localhost:3001                                                 | `attendance-frontend` (nginx:80) |
| Backend API | http://localhost:8081/api                                             | `attendance-backend` (8080)      |
| Swagger     | http://localhost:8081/swagger-ui.html                                 |                                  |
| Health      | http://localhost:8081/api/health                                      |                                  |
| AI Service  | http://localhost:8001/health                                          | `attendance-ai` (8001)           |
| Postgres    | localhost:5433 (user: attendance / pass: attendance / db: attendance) | `attendance-postgres`            |
| Redis       | localhost:6379                                                        | `attendance-redis`               |

Tài khoản seed sẵn (từ `DataSeeder`): `admin / 123456`, `teacher01 / 123456`, `sv001 / 123456`.

**Dừng / xóa:**

```powershell
docker compose down        # dừng, giữ volume pgdata
docker compose down -v     # xóa luôn DB (reset sạch)
docker compose logs -f     # xem log tất cả
```

## 3. Biến môi trường

File `.env` (copy từ `.env.example`) được `docker-compose.yml` đọc lúc build:

```
VITE_BASE_BE=http://localhost:8081/api   # FE build-time, phải khớp host port backend
VITE_WSS_URL=ws://localhost:8081/ws
JWT_SECRET=0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF  # 64 ký tự hex (512-bit), -> APP_JWT_SECRET
QR_SECRET=FEDCBA9876543210FEDCBA9876543210FEDCBA9876543210FEDCBA9876543210  # 64 ký tự hex (512-bit), -> APP_QR_SECRET, phải >= 32 ký tự
```

> Frontend dùng `VITE_` là build-time (`frontend/Dockerfile` có `ARG/ENV` + `docker-compose.yml: frontend.build.args`). Đổi `.env` phải `docker compose up --build` lại.

Backend fallback trong `backend/src/main/resources/application.yml` nên chạy không có `.env` vẫn lên, nhưng prod bắt buộc đổi secret.

## 4. Chạy dev không dùng Docker (tùy chọn)

Cần Postgres + Redis local (hoặc chạy riêng 2 service infra):

```powershell
# chỉ chạy infra
docker compose up -d postgres redis

# backend
cd backend
./gradlew bootRun
# -> http://localhost:8080/api (application.yml mặc định localhost:5432, sửa SPRING_DATASOURCE_URL nếu dùng 5433)

# ai-service
cd ai-service
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8001

# Kiểm tra /health: model_loaded, liveness_loaded, temporal_model_enabled đều true.
# Liveness dùng MiniFASNetV2 và model video MTL có sẵn trong ai-service/models, chạy CPU local.
# Có thể đặt LIVENESS_THRESHOLD (mặc định 0.5) trước khi chạy AI service.

# frontend
cd frontend
npm ci
npm run dev  # -> http://localhost:3000 (VITE_PORT trong .env)
```

Frontend local mặc định gọi `/api` và `/ws` trên cùng địa chỉ đang mở, qua proxy Vite
tới backend `127.0.0.1:8080`. Vì vậy dùng `localhost:3000` hoặc `127.0.0.1:3000`
đều giữ được cookie đăng nhập. Nếu backend chạy cổng khác, copy
`frontend/.env.example` thành `frontend/.env.local`, sửa `API_PROXY_TARGET` rồi
khởi động lại Vite. File `.env` ở gốc vẫn dùng cho Docker Compose.

### Frontend trên Vercel

Đặt **Root Directory** của project Vercel là `frontend`, **Framework Preset** là
Vite, **Build Command** là `npm run build` và **Output Directory** là `dist`.
Nếu repository trên Vercel chỉ chứa nội dung thư mục frontend thì để Root Directory
ở gốc repository đó.

File `frontend/vercel.json` đưa các đường dẫn giao diện `/login`, `/student`,
`/teacher`, `/admin` và các trang con về `index.html` để React Router xử lý.
Thiếu cấu hình này, chuyển trang trong ứng dụng vẫn hoạt động nhưng mở trực tiếp
hoặc tải lại `/student/attendance-history` sẽ gặp `404 NOT_FOUND` của Vercel.
File `frontend/nginx.conf` chỉ áp dụng khi chạy container Nginx, không được Vercel đọc.

Sau khi đưa cấu hình vào nhánh đang triển khai, tạo deployment mới có commit đó.
Reload một deployment cũ không áp dụng cấu hình vừa sửa. Giữ nguyên cấu hình API
đang hoạt động; các rewrite giao diện không xử lý `/api`, `/ws` hoặc `/assets`.
Kiểm tra bằng cách mở trực tiếp `/login`, `/student/attendance-history` và
`/teacher/attendance-history`, rồi tải lại trang. Khi chưa đăng nhập, ứng dụng sẽ
chuyển về trang đăng nhập thay vì hiện 404 của hosting.

Tham khảo: [Vercel – Vite SPA deep linking](https://vercel.com/docs/frameworks/frontend/vite#using-vite-to-make-spas).

## 5. Thứ tự khởi động & Healthcheck

`docker-compose.yml` đã cấu hình:

- `postgres`/`redis` -> `healthcheck: pg_isready / redis-cli ping`
- `ai-service` -> `curl /health`
- `backend` -> `depends_on: postgres, redis, ai-service: healthy` + `healthcheck: curl /api/health` (start_period 60s)
- `frontend` -> `depends_on: backend: healthy` + `healthcheck: curl /`

Nên frontend không bao giờ lên trước khi backend sẵn sàng.

## 6. Troubleshooting

| Lỗi                                                        | Nguyên nhân              | Fix                                                                             |
| ---------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------- |
| `open //./pipe/dockerDesktopLinuxEngine: cannot find file` | Docker Desktop chưa chạy | Mở Docker Desktop, đợi `Engine running`, chạy lại `docker compose up`           |
| `unable to get image aface-attendacne-frontend`            | Chưa build               | Dùng `docker compose up --build` (có `--build`), không phải `docker-compose` cũ |
| `curl: not found` trong healthcheck                        | Image cũ chưa cài curl   | `docker compose build --no-cache backend frontend`                              |
| Frontend gọi `localhost:8080` 404                          | `.env` cũ còn port 8080  | Sửa `.env` thành `8081`, rebuild: `docker compose up --build -d`                |
| Lần đầu AI load lâu / `model_loaded: false`                | Đang download buffalo_l  | Đợi 2-5 phút, check `docker compose logs ai-service`                            |
| Port 5433/8081/3001 đã dùng                                | Đụng app local           | Đổi `ports: "HOST:CONTAINER"` trong `docker-compose.yml`                        |

## 7. Cấu trúc thư mục

```
aface-attendacne/
├── docker-compose.yml      # orchestration 5 services
├── .env.example            # mẫu env
├── frontend/               # React 19 + Vite 8 + Tailwind 4, build ra nginx:alpine
│   ├── Dockerfile          # multi-stage: node build -> nginx, ARG VITE_*
│   └── nginx.conf
├── backend/                # Spring Boot 3.3, Java 21, Flyway + pgvector
│   ├── Dockerfile          # gradle bootJar -> eclipse-temurin:21-jre + curl
│   └── src/main/resources/application.yml
└── ai-service/             # FastAPI, InsightFace buffalo_l và MiniFASNetV2 liveness
    ├── Dockerfile
    └── app/main.py
```

## 8. Luồng quét điểm danh tự động

Sinh viên chọn buổi học, quét QR bằng camera hoặc dán mã. Backend xác nhận đúng
buổi, danh sách lớp và thời gian được phép trước khi cấp phiên quét 90 giây.
Phiên này chỉ dùng một lần, gắn với tài khoản và buổi học; tạo phiên mới sẽ vô
hiệu phiên cũ. Mỗi tài khoản được tạo tối đa 6 phiên trong 60 giây. Flyway tự
chạy V16, V17 (phiên quét) và V18 (yêu cầu giảng viên kiểm tra) khi khởi động backend mới.

Sau khi QR hợp lệ, GPS và hồ sơ sẵn sàng, camera trước tự ghi video khoảng
2,4 giây, không thu âm, khi mặt nằm ổn định trong khung. Giao diện hiển thị
tiến trình thu hình và hạn phiên; đây không phải phần trăm độ tin cậy AI. Camera
được tắt khi gửi kết quả, chuyển trang hoặc ẩn tab. Lỗi xác thực được giữ trên
trang để sinh viên biết cách thử lại; không tự gửi lại ảnh bằng phiên đã dùng.

Backend nhận video qua `POST /api/attendance/check-video`, kiểm tra lại điều kiện
buổi học trước và sau khi gọi AI. Server giải mã WebM/MP4, chọn 8 khung cách nhau
250 ms và chạy InsightFace để đối chiếu hồ sơ, MiniFASNetV2 trên từng khung,
cùng model video MTL (EfficientNet-B2 + TSM). Video tối đa 6 MiB, dài 1,9–4 giây,
tối đa 1920 pixel mỗi chiều và 2,1 triệu pixel. Video lỗi, đóng băng, nhiều mặt,
khác hồ sơ, AI thiếu model hoặc quá tải đều không được tự ghi có mặt.
API JSON điểm danh cũ bị chặn để tránh bỏ qua bước xác thực video.

Chỉ khi cả nhận diện và các kiểm tra liveness đạt, hệ thống mới tự ghi có mặt.
Nếu khớp hồ sơ nhưng kiểm tra liveness chưa đạt, hệ thống tạo yêu cầu **chờ giảng viên
kiểm tra**, chưa ghi có mặt. Sinh viên thấy trạng thái chờ ngay cả khi tải lại trang.
Giảng viên xem yêu cầu trong phiên hoặc báo cáo lớp, mở popup mới tải ảnh và phải
nhập lý do khi xác nhận có mặt hoặc đánh vắng. Quyền xem/duyệt được kiểm tra theo
lớp phụ trách; quyết định lưu người duyệt, thời điểm, lý do và lịch sử điều chỉnh.
Giảng viên cần đối chiếu thực tế; ảnh trong popup hỗ trợ kiểm tra danh tính,
không tự chứng minh liveness. Sinh viên xem được lý do sau khi giảng viên xử lý.

Video chỉ được dùng tạm khi suy luận rồi xóa; lưu một ảnh do server trích từ video
để giảng viên kiểm tra, không nhận ảnh minh chứng riêng từ client. Danh sách trả
metadata, ảnh có API riêng với quyền truy cập và `Cache-Control: no-store`.
AI chạy local trong cùng container, API AI chỉ publish trên localhost;
trình duyệt gọi backend đã xác thực. Model MTL được đóng gói cùng Docker,
ONNX Runtime 1.20.1 hỗ trợ model IR 10. Cache InsightFace dùng volume riêng.
`/health` phải trả `temporal_model_enabled: true`,
`liveness_method: "minifasnet_v2_and_mtl_video"`, `uncertain_policy: "teacher_review"`.

**Giới hạn của bản lab:** model video là model nghiên cứu, có thể chuyển người
thật sang chờ duyệt và vẫn có nguy cơ bỏ sót giả mạo. Bộ mẫu công khai nhỏ chưa
đủ để kết luận độ chính xác, camera web cũng không chứng minh nguồn hình đáng tin.
Xem [kết quả và cách tái chạy thử nghiệm](ai-service/models/README.md).
Không có tuyên bố đạt tiêu chuẩn ngân hàng hoặc chặn mọi ảnh/video phát lại.

Với FE/BE chạy riêng trong VS Code: khởi động lại backend và AI sau khi cập
nhật; frontend dev tự tải thay đổi. Với AI bằng Docker, cần Docker Desktop đang
chạy rồi dùng `docker compose up -d --build ai-service`; lệnh `build` riêng chỉ
tạo image và chưa thay container đang chạy. Toàn bộ stack Docker cần build cả
frontend để nhận giao diện video và giới hạn tải lên Nginx mới.
