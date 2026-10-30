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

## Phase 8 - Face + Liveness (kéo sớm - docx:5.2,10.4,10.5) ✅ DONE 2026-09-09

- [x] **8.1 AI** - `ai-service/app/main.py` buffalo_l CPU 1 worker (mock fallback nếu chưa load model, 10 concurrent) endpoints `/enroll /verify /liveness` health, CORS, cosine sim 0.45
- [x] **8.2 BE** - `FaceProfile` TEXT 512 + `FaceProfileRepository`, `FaceService` enroll (call AI /enroll fallback mock) + verify (cosine), `FaceController` `POST /api/student/face/enroll + /verify` @PreAuthorize, `RestTemplateConfig`, `app.ai-service.base-url`
- [x] **8.3 FE** - `pages/student/face-enroll` (Webcam, capture, enroll + verify, react-webcam), route `/student/face-enroll`, build face-enroll 9.8k PASS, test mock enroll 512 verified + verify 0.85 pass

## Phase 4 - Import TKB + Room (docx:3.2) ✅ DONE 2026-09-09

- [x] **4.1 BE** - Entities `Course, CourseClass, Teacher, Room, Schedule` + repos, `TimetableImportService` preview (validate 8 cột Mã HP|Tên HP|Lớp HP|Giáo viên|Ngày|Tiết BD|KT|Phòng, báo mapping DB sẽ tạo/đã tồn tại), `confirm @Transactional` (tạo Course|Class|Teacher|Room|Schedule, rollback nếu lỗi), `TimetableImportController` `POST /api/admin/timetable/import + /import/confirm` (@PreAuthorize ADMIN), url riêng `/api/admin/timetable/*` khác `/api/admin/students/*`
- [x] **4.2 FE** - `pages/admin/import-timetable` + `dashboard` link, `ExcelDropzone` tái dùng, loading spinner khi server xử lý, toast success từ server `createdSchedules` + preview `sẽ tạo` trước confirm, route `/admin/import-timetable`

## Phase 5 - Enrollment + Lịch (docx:3.3) ✅ DONE 2026-09-09

- [x] **5.1 BE** - `Enrollment` entity + IdClass + repo, `EnrollmentService` sync `POST /api/admin/enrollments/sync` (validate SV/Lớp, skip exists, @Transactional), `ScheduleService` `GET /api/teacher/schedules?date` + `/api/student/schedules?date` (lấy từ Enrollment+Schedule, không cần nhập thủ công, map Course|Class|Teacher|Room)
- [x] **5.2 FE** - `pages/admin/enrollment-sync` (ExcelDropzone + manual add, POST sync), `pages/teacher/schedule` + `pages/student/schedule` (date filter, table), `dashboard` link, routes `/admin/enrollment-sync`, `/teacher`, `/student`

## Phase 6 - Session + QR (docx:4.2,10.1) ✅ DONE 2026-09-09

- [x] **6.1 BE** - `AttendanceSession, AttendanceRecord` entities + repos, `QrTokenUtil` JWT 30s (HS256 64char), `AttendanceSessionService` create/refreshQr/close/list, `AttendanceService` check QR+Enrollment+trùng (GPS/Face để Phase 7-8), `AttendanceSessionController` `POST /api/teacher/sessions + /{id}/refresh-qr + /{id}/close + GET /{id}`, `AttendanceController` `POST /api/attendance/check`, ApiResponse bọc, @PreAuthorize
- [x] **6.2 FE** - `pages/teacher/session.tsx` (QRCodeSVG 30s auto refresh, close, records), `pages/student/attend.tsx` (Input QR + GPS hook + deviceInfo, POST /attendance/check), `qrcode.react` 18k, routes `/teacher/session/:id` + `/student/attend`, build session 18k PASS

## Phase 7 - GPS Geofencing (docx:10.3) ✅ DONE 2026-09-14

- [x] **7.1 BE - GPS Validation Service**:
  - `util/HaversineUtil` distance calc, `service/GpsService` validate `distance <= room.radius_m` (50-200m configurable per Room), check mock location, integrate into `AttendanceService.check()` step 3 (docx:5.4). Unit test `HaversineUtilTest` (Hanoi-HCM ~1138km haversine, 1716km đường bộ).
  - `Room` already has `lat/lng/radius_m` from Phase 4; add `PUT /api/admin/rooms/{id}` to configure GPS.
- [x] **7.2 BE - Room GPS Config API**:
  - `RoomController` CRUD + `GET /api/rooms` for student to fetch allowed area.
- [x] **7.3 FE - Geolocation Integration**:
  - `hooks/useGeolocation` (accuracy + mock detect) + `components/common/GeolocationBadge` (show distance, status: inside/outside, accuracy), integrate into `pages/student/attend.tsx` (auto get GPS before check, block if outside radius, show toast).
  - `pages/admin/rooms.tsx` (admin config Room lat/lng/radius via Dialog).
- [x] **7.4 FE - Admin Layout Integration** (EN):
  - Admin UI has `AdminLayout` with `Header` (user, logout) + `Sidebar` (nav) + `Body` (`Outlet`). Sidebar: `Dashboard` (/admin), `Import` (children: Students /admin/import-students, Timetable /admin/import-timetable, Enrollment Sync /admin/enrollment-sync), `Import History` (/admin/import-history), `Rooms` (/admin/rooms). Each nav has `models/Navigation.ts`.

## Phase 8 - Face Verification + Liveness Refinement (docx:10.4,10.5) ✅ DONE 2026-09-14

- [x] **8.1 BE - Face Integration in Attendance**:
  - Enhance `AttendanceService.check()` to call `FaceService.verify()` + `Liveness` after GPS, before save (docx:5.4 steps 4-5). Threshold `cosine >0.45` configurable via `app.face.threshold`.
  - `FaceProfile` already done; add `GET /api/student/face/status` to check enrolled.
- [x] **8.2 FE - Student Face Flow**:
  - `pages/student/face-enroll.tsx` add liveness hint (blink/head turn) + status badge `GET /status`. `pages/student/attend.tsx` integrate Face capture (Webcam, capture image + GPS + QR) in one flow: QR -> GPS -> Liveness -> Face -> submit (`imageBase64`).
- [x] **8.3 FE - Teacher/Student Role UI**:
  - Teacher UI: `TeacherLayout` (Header/Sidebar/Body) with `Schedule` (/teacher) + `Session` (/teacher/session/:id). Student UI: `StudentLayout` with `Schedule` (/student) + `Attend` (/student/attend) + `Face Enroll` (/student/face-enroll). Each layout has `models/Navigation.ts`.

## Phase 9 - Realtime Attendance (docx:4.3) ✅ DONE 2026-09-14

- [x] **9.1 BE - WebSocket**:
  - `config/WebSocketConfig` STOMP `+ SockJS` endpoint `/ws` (reuse `frontend/src/services/api/socket.ts` STOMP client), broker `/topic`, `AttendanceService` emit `attendance:new` to `/topic/session/{id}` on `AttendanceRecord` creation, `AttendanceSessionService` emit `session:closed`.
  - `Security` allow `/ws/**` with JWT via `?token=` query (already in `socket.ts:42` + `WebSocketConfig:HandshakeInterceptor`).
- [x] **9.2 FE - Realtime Teacher View**:
  - `hooks/useAttendanceSocket` subscribe `/topic/session/{id}`, update `presentCount` live without reload (docx:4.3). `pages/teacher/session.tsx` show live table `Present/Absent` with `sonner` toast on new attendance.
  - `services/api/socket.ts` fallback `VITE_WSS_URL || ws://host/ws`.

## Phase 10 - Reports & Export ✅ DONE 2026-09-14

- [x] **10.1 BE** - `GET /api/teacher/sessions/{id}/records`, `GET /api/admin/reports/export?sessionId=&format=excel` (POI), include `AttendanceRecord` + `Student` + `Room` + `Face confidence`. `RateLimitConfig` 429 10/min sliding window (bucket4j-core 8.7.0 compat).
- [x] **10.2 FE** - `pages/teacher/reports.tsx` + `pages/admin/reports.tsx` with `Export Excel` button, `429` handling via `toast`.
