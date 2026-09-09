# TASKS - aface-attendacne

> Thứ tự đã kéo Phase 8 (Face) lên sau Phase 3 để test sớm. 10 concurrent ~1 worker.

## Phase 1 - Init monorepo (1 ngày) ✅ DONE 2026-09-09

- [x] **1.1 FE scaffold** - `frontend` Vite React TS + Tailwind v4 shadcn thuần (copy job24: vite.config, tsconfig, components.json, index.css, core/http, services/axios+socket, store, routers). Deps tối thiểu. DoD: `pnpm dev` chạy, alias `@` ok. - Verified `npm run build PASS`
- [x] **1.2 BE scaffold** - `backend` Spring Boot 3.3 + Gradle wrapper + `build.gradle.kts` + `application.yml` + Flyway V1 (11 bảng + vector). DoD: `./gradlew bootRun` migrate ok. - Verified `./gradlew build -x test PASS`
- [x] **1.3 Infra** - `docker-compose.yml` (postgres pgvector:5432, redis:6379, ai-service:8001 stub, backend:8080, frontend:3000) + `.env.example`.

## Phase 2 - Auth JWT RBAC ✅ DONE 2026-09-09 (JWT + Cookie HttpOnly)

- [x] **2.1 BE** - User entity, JwtTokenProvider, JwtAuthFilter, AuthController `POST /api/auth/login` (Set-Cookie 3 cookies), GlobalExceptionHandler, roles ADMIN/TEACHER/STUDENT, DataSeeder
- [x] **2.2 FE** - `pages/login` (RHF+Zod), Guards, zustand store, axios 401 interceptor, js-cookie + withCredentials

## Phase 3 - Import SV Excel (docx:3.1) ✅ DONE 2026-09-09

- [x] **3.1 BE** - Student entity, ImportService POI, `POST /api/admin/students/import` + `/confirm`, validate MSSV/email, DataFormatter fix, User auto-create 123456
- [x] **3.2 FE** - `pages/admin/import-students`, `components/common/ExcelDropzone`, preview table + confirm, route /admin/import-students

## Phase 8 - Face + Liveness (kéo sớm - docx:5.2,10.4,10.5)

- [ ] **8.1 AI** - `ai-service/app/main.py` buffalo_l CPU, 1 worker, endpoints `/enroll /verify /liveness`, FaceClientService WebClient
- [ ] **8.2 BE** - FaceProfile vector512, `POST /api/student/face/enroll`
- [ ] **8.3 FE** - `pages/student/face-enroll, pages/student/attend` (react-webcam) - test 10 concurrent

## Phase 4 - Import TKB + Room (docx:3.2) ✅ DONE 2026-09-09

- [x] **4.1 BE** - Entities `Course, CourseClass, Teacher, Room, Schedule` + repos, `TimetableImportService` preview (validate 8 cột Mã HP|Tên HP|Lớp HP|Giáo viên|Ngày|Tiết BD|KT|Phòng, báo mapping DB sẽ tạo/đã tồn tại), `confirm @Transactional` (tạo Course|Class|Teacher|Room|Schedule, rollback nếu lỗi), `TimetableImportController` `POST /api/admin/timetable/import + /import/confirm` (@PreAuthorize ADMIN), url riêng `/api/admin/timetable/*` khác `/api/admin/students/*`
- [x] **4.2 FE** - `pages/admin/import-timetable` + `dashboard` link, `ExcelDropzone` tái dùng, loading spinner khi server xử lý, toast success từ server `createdSchedules` + preview `sẽ tạo` trước confirm, route `/admin/import-timetable`

## Phase 5 - Enrollment + Lịch (docx:3.3)

- [ ] **5.1 BE** - Enrollment, `POST /api/admin/enrollments/sync`, `GET /api/teacher/schedules, /api/student/schedules`
- [ ] **5.2 FE** - `pages/teacher/schedule, pages/student/schedule`

## Phase 6 - Session + QR (docx:4.2,10.1)

- [ ] **6.1 BE** - AttendanceSession, QrTokenUtil JWT 30s, `POST /api/teacher/sessions, /refresh-qr, /close`
- [ ] **6.2 FE** - `pages/teacher/session/[id]`, `components/common/QrRefreshCard` (qrcode.react thêm khi tới phase)

## Phase 7 - GPS (docx:10.3)

- [ ] **7.1 BE** - HaversineUtil, GpsService `distance <= radius`
- [ ] **7.2 FE** - `hooks/useGeolocation`, `GeolocationBadge`

## Phase 9 - Realtime (docx:4.3)

- [ ] **9.1 BE** - WebSocket STOMP config, emit `/topic/session/{id}`
- [ ] **9.2 FE** - subscribe live table `Đã có mặt/Chưa`

## Phase 10 - Báo cáo

- [ ] **10.1 BE** - `GET /api/teacher/sessions/{id}/records, /reports/export`
- [ ] **10.2 FE** - reports + export, 429 handling
