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
uvicorn app.main:app --host 0.0.0.0 --port 8001

# Kiểm tra /health: model_loaded và liveness_loaded phải đều là true.
# Liveness dùng model MiniFASNetV2 có sẵn trong ai-service/models, chạy CPU local.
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
