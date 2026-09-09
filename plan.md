# Plan - Hệ thống điểm danh sinh viên (QR + GPS + Face + Liveness)

> Nguồn luồng: `luong_hoat_dong_he_thong_diem_danh (1).docx` - 3 actor ADMIN/TEACHER/STUDENT, 11 bảng, 10 bước triển khai.
> Chốt stack: React Vite TS + Spring Boot (Gradle wrapper) + PostgreSQL + pgvector + Tailwind v4 shadcn thuần + Zod + RHF + Jest + InsightFace (10 concurrent).

## 1. Kiến trúc

```
FE Vite React TS (shadcn thuần, common tự custom)
  -> REST + STOMP WS -> BE Spring Boot :8080 -> Python FastAPI InsightFace :8001 (buffalo_l, 1 worker ~1GB, CPU)
  -> PostgreSQL 16 + pgvector + Redis + MinIO (docker-compose)
```

- 10 concurrent = 10 SV bấm điểm danh cùng 1s -> BE 30 threads + Hikari 10 + AI 1 worker queue ~8-12s P95, vượt trả 429.
- FE chỉ copy tối thiểu từ `job24-ui-recruiter`: `vite.config.ts`, `tsconfig.json`, `components.json`, `src/index.css`, `src/core/http/*`, `src/services/axios.ts`, `src/services/socket.ts`, `src/store/current-user.store.ts`, `src/routers/routes.tsx`. Bỏ `viec60s-design-system`.

## 2. Cấu trúc thư mục

```
aface-attendacne/
  plan.md, PROGRESS.md, docker-compose.yml, .env.example
  frontend/ (Vite)
    src/{core/http, services, store, routers, components/{ui,common}, pages/{admin,teacher,student}, schemas, lib, queries, hooks}
    vite.config.ts, components.json, tailwind v4, jest.config.ts (node/jsdom)
  backend/ (Spring Boot Gradle)
    gradlew, build.gradle.kts
    src/main/java/com/aface/attendance/{config,controller,dto,entity,repository,service,security,util,exception}
    src/main/resources/{application.yml, db/migration/V1__init.sql}
    src/test/java/...
  ai-service/ (FastAPI)
    app/main.py, requirements.txt, Dockerfile
```

## 3. DB - Flyway V1

`users, teachers, students, courses, course_classes, enrollments(PK composite), rooms(lat/lng/radius 100m), schedules, attendance_sessions(status OPEN/CLOSED, qr_token_hash, qr_expires_at), attendance_records(UNIQUE session+student, lat/lng/distance/face_conf/liveness/device_info JSONB), face_profiles(student_id PK, embedding vector(512))` + extension `vector`.

## 4. Luồng điểm danh - docx:5.4

`POST /api/attendance/check {qrToken, lat, lng, imageBase64}` -> 1) QR JWT 30s + OPEN -> 2) Enrollment tồn tại -> 3) Haversine <= room.radius -> 4) Liveness -> 5) Face cosine >0.45 -> 6) không trùng -> tạo AttendanceRecord + emit `WS /topic/session/{id}`.

QR: `JWT{sid, exp 30s}` + refresh 30s trên màn hình GV. Lỗi theo docx:6 (QR hết hạn, không thuộc lớp, GPS ngoài, liveness fail, face mismatch, đã điểm danh).

## 5. API chính

```
POST /api/auth/login
POST /api/admin/students/import + /confirm (POI preview lỗi MSSV/email)
POST /api/admin/timetable/import (Mã HP->Course, Lớp HP->CourseClass, docx:3.2)
POST /api/admin/enrollments/sync
GET  /api/teacher/schedules?date=today
POST /api/teacher/sessions {scheduleId} -> {sessionId, qrToken}
POST /api/teacher/sessions/{id}/refresh-qr, /close
POST /api/student/face/enroll , POST /api/attendance/check
WS   /ws (STOMP) brokerURL VITE_WSS_URL?token=...
```

Excel: POI `poi-ooxml 5.2.5`, validate thiếu/trùng MSSV, preview table (common/ExcelDropzone).

## 6. InsightFace

`ai-service/app/main.py` - `insightface.app.FaceAnalysis(name='buffalo_l', providers=['CPUExecutionProvider'])` - endpoints `/enroll /verify /liveness` - Spring `FaceClientService` (WebClient) gọi nội bộ.

## 7. Lộ trình (docx:9) - Đã kéo Phase 8 lên sớm để test

1. Init monorepo + docker-compose + Flyway V1
2. Auth JWT + RBAC
3. Import SV Excel
4. **Face + Liveness (1 worker) - kéo sớm sau Phase 3**
5. Import TKB + Room
6. Enrollment + lịch GV/SV
7. Session + QR 30s
8. GPS
9. Realtime STOMP
10. Báo cáo + export

## 8. Quy ước log tiến trình

Sau mỗi phase cập nhật `PROGRESS.md` (Done/Files/Next/Blockers) để hôm sau đọc tiếp.

## 9. Tradeoff đã chốt

- FE shadcn thuần, common tự custom khi cần
- AI 10 concurrent 1 worker ~1GB, vượt queue trả 429
- Chỉ thêm dependency khi tới phase (qrcode.react chưa thêm vội)
