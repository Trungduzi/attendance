# PROGRESS - aface-attendacne

> Log sau mỗi lần code để ngày mai đọc tiếp. Format: Done / Files / Next / Blockers

## 2026-09-09 - Khởi tạo plan

- Done:
  - Phân tích `luong_hoat_dong_he_thong_diem_danh (1).docx` (10395 chars) - 3 actor, luồng 6 bước điểm danh, 10 bước triển khai
  - Soi cấu trúc `job24-ui-recruiter` (vite.config, tsconfig, components.json, index.css, core/http, services/axios+socket, routers) và `staff-admin-recruiter` (layered BE)
  - Chốt stack: Vite React TS + Spring Boot Gradle + PostgreSQL pgvector + Tailwind v4 shadcn thuần + InsightFace 10 concurrent 1 worker ~1GB
  - Xuất `plan.md`
- Files:
  - `G:\code\aface-attendacne\plan.md`
  - `G:\code\aface-attendacne\PROGRESS.md`
- Next:
  - Phase 1: Init monorepo - `frontend` (Vite TS shadcn), `backend` (gradlew + build.gradle.kts + Flyway V1), `ai-service` (FastAPI stub), `docker-compose.yml`
- Blockers: Đang ở Build Mode, chờ lệnh bắt đầu code Phase 1

## 2026-09-09 - Chia task (Phase 8 kéo sớm để test)

- Done:
  - Chia WBS 10 phase thành 23 subtask, kéo Phase 8 (Face) lên ngay sau Phase 3 (Import SV) để test sớm
  - Chốt FE minimal: chỉ copy cần từ job24, bỏ viec60s-design-system, components/common để trống
  - Chốt 10 concurrent: AI 1 worker ~1GB, BE Hikari 10, vượt queue trả 429
- Files:
  - `TASKS.md` (23 subtask chi tiết)
- Next:
  - Thứ tự mới: 1 Init -> 2 Auth -> 3 Import SV -> 8 Face -> 4 TKB/Room -> 5 Enrollment/Lịch -> 6 Session/QR -> 7 GPS -> 9 Realtime -> 10 Báo cáo
- Blockers: -

## 2026-09-09 - Bắt đầu code Phase 1

- Done: (đang thực hiện)
- Files: (sẽ cập nhật sau mỗi phase)
- Next: 1.1 FE scaffold, 1.2 BE scaffold, 1.3 docker-compose + ai-service
- Blockers: -

## 2026-09-09 - Hoàn thành Phase 1 Init monorepo

- Done:
  - FE: Vite 8 + React 19 + TS 5.8 + Tailwind v4 shadcn thuần, copy job24 minimal (vite.config tsconfig components.json index.css core/http services/axios+socket store/routers hooks), build pass `310kB gzip 98kB`
  - BE: Spring Boot 3.3.5 + Gradle 8 wrapper, build.gradle.kts, application.yml (Hikari 10), entity User, Flyway V1 11 bảng (users teachers students courses course_classes enrollments rooms schedules attendance_sessions attendance_records face_profiles vector512), build pass
  - Infra: docker-compose (postgres pgvector ankane/pgvector, redis 7, ai-service 8001 1 worker 1GB, backend 8080, frontend 80), .env.example, ai-service FastAPI stub (mock enroll/verify/liveness health concurrency 10), Dockerfiles BE/FE/AI
- Files:
  - `frontend/{vite.config.ts, tsconfig.*, components.json, src/index.css, src/core/http/*, src/services/axios.ts + socket.ts, src/store/current-user.store.ts, src/routers/routes.tsx, src/lib/utils+haversine, src/hooks/useGeolocation, src/pages/*, jest.config.ts}`
  - `backend/{build.gradle.kts, settings.gradle.kts, gradlew, src/main/java/com/aface/attendance/AttendanceApplication.java, src/main/java/com/aface/attendance/entity/User.java, src/main/resources/application.yml, src/main/resources/db/migration/V1__init.sql, Dockerfile}`
  - `docker-compose.yml`, `.env.example`, `ai-service/{app/main.py, requirements.txt, Dockerfile}`, `frontend/Dockerfile + nginx.conf`
  - `plan.md`, `TASKS.md` cập nhật thứ tự 8 kéo sớm
- Next: Phase 2 Auth JWT RBAC (BE JwtTokenProvider + FE login) -> Phase 3 Import SV -> Phase 8 Face
- Blockers: Chưa có DB thật để test Flyway, cần `docker compose up postgres` trước khi Phase 2
- Verify: `frontend: npm run build PASS`, `backend: ./gradlew build -x test PASS`

## 2026-09-09 - Hoàn thành Phase 2 Auth JWT + Cookie

- Done:
  - BE: `repository/UserRepository`, `dto/LoginRequest/Response`, `security/JwtTokenProvider` (jjwt 0.12.5, exp 1h + refresh 7d), `JwtAuthFilter` (đọc Bearer + Cookie fallback), `config/SecurityConfig` (CORS allowCredentials, stateless, permit /api/auth/**), `service/AuthService`, `controller/AuthController` (POST /api/auth/login set 3 cookies HttpOnly accessToken + refreshToken + readable accessToken_readable, POST /logout, GET /me), `exception/GlobalExceptionHandler`, `controller/HealthController`, `config/DataSeeder` (seed admin/teacher01/sv001 pass 123456 BCrypt)
  - FE: `lib/cookies.ts` (js-cookie, TOKEN_COOKIE=accessToken_readable), `services/auth.service.ts` (login/logout + set cookie + zustand), `services/axios.ts` (getToken fallback cookie + withCredentials true), `pages/login.tsx` (RHF+Zod, toast, hiển thị 3 tài khoản demo), `components/common/ProtectedRoute.tsx`, `store/current-user.store.ts` (role ADMIN/TEACHER/STUDENT)
  - Auth chuẩn: JWT Bearer + Cookie fallback, CORS credentials, SameSite Lax, BCrypt, DataSeeder
- Files:
  - `backend/src/main/java/com/aface/attendance/{repository/UserRepository.java, dto/request/LoginRequest.java, dto/response/LoginResponse.java, security/JwtTokenProvider.java, security/JwtAuthFilter.java, config/SecurityConfig.java, config/DataSeeder.java, service/AuthService.java, controller/AuthController.java + HealthController.java, exception/GlobalExceptionHandler.java, resources/db/migration/V2__seed_users.sql}`
  - `backend/src/main/resources/application.yml` (jwt secret, ai-service url, qr secret)
  - `frontend/src/{lib/cookies.ts, services/auth.service.ts, services/axios.ts, pages/login.tsx, components/common/ProtectedRoute.tsx, store/current-user.store.ts}`
  - Deps thêm: `frontend: js-cookie + @types/js-cookie`, BE: jjwt, spring-security, mapstruct, lombok
- Next: Phase 3 Import SV Excel (POI preview) -> Phase 8 Face kéo sớm
- Blockers: Chưa test e2e login vì postgres chưa up, cần `docker compose up postgres redis` rồi `./gradlew bootRun` test `POST /api/auth/login` với admin/123456
- Verify: `frontend: npm run build PASS (181k login chunk)`, `backend: ./gradlew build -x test PASS`

## 2026-09-09 - Fix docker-compose up lỗi + chạy BE với Postgres local

- Lỗi gặp: `docker compose up -d` -> `open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified` + `unable to get image ankane/pgvector:latest` - nguyên nhân: `com.docker.service` STOPPED (WIN32_EXIT_CODE 1077, Access is denied, cần Run as Administrator) + `pgvector` extension chưa có trên Postgres local `G:\vanphong\PostgreSQL\17`
- Fix:
  - Sửa `backend/src/main/resources/db/migration/V1__init.sql:1` fallback `DO $$ CREATE EXTENSION vector EXCEPTION ... TEXT` và đổi `face_profiles.embedding vector(512) -> TEXT` để chạy được với Postgres 17 local không có pgvector
  - Dùng Postgres local sẵn `postgresql-x64-17 Running` (`G:\vanphong\PostgreSQL\17\bin\pg_ctl`) thay vì Postgres Docker: tạo `USER attendance / DB attendance`, test `psql -U attendance -h localhost -d attendance ok`
  - Chạy BE trực tiếp `.\gradlew bootRun` (không qua Docker) -> Flyway V1+V2 migrate ok, DataSeeder seed 3 user, `api/health ok`, `POST /api/auth/login admin/123456 -> JWT ok`
  - Để dùng Docker sau này: chuột phải Docker Desktop -> Run as administrator rồi `docker compose up -d`
- Files: `V1__init.sql`, `docker-compose.yml` giữ nguyên (postgres pgvector cho Docker), `.env.example`
- Next: FE `npm run dev` (port 3000) test login với BE 8080 (cookie HttpOnly + readable), rồi Phase 3 Import SV
- Verify: `curl http://localhost:8080/api/health -> {"status":"ok"}`, `login admin/123456 -> accessToken 3600000ms`
- Blockers: Docker Desktop cần admin nếu muốn `compose up`, tạm thời dev local không cần Docker (BE+FE chạy trực tiếp, ai-service mock)

## 2026-09-09 - Chạy local full để test web (không Docker)

- Done:
  - Stop docker postgres/redis (giữ local postgres 5432) để nhẹ, BE local 8080 (java 11512) health ok, 3 login pass (admin/teacher01/sv001 123456)
  - Sửa docker-compose host ports 5433/8081/3001 để tránh đụng local 5432/8080/3000, fix ai-service Dockerfile thêm g++ để build insightface
  - Start FE `npm run dev --port 3000 --host 0.0.0.0` (node 8748 LISTENING 0.0.0.0:3000, Vite 8), CORS Access-Control-Allow-Origin http://localhost:3000 + Allow-Credentials true đã pass
- Files: `docker-compose.yml` (ports 5433/8081/3001), `ai-service/Dockerfile` (g++ fix)
- Next: Mở http://localhost:3000 -> /login -> test 3 tài khoản, kiểm tra cookie accessToken_readable + HttpOnly accessToken, rồi Phase 3 Import SV
- Verify: `Invoke-RestMethod /api/auth/login admin/teacher01/sv001 PASS`, `curl -I http://localhost:3000 200 OK`, `netstat 3000 LISTENING 8748`, `8080 LISTENING 11512`
- Blockers: -

## 2026-09-09 - Sửa auth chuẩn: accessToken 5p memory, refreshToken HttpOnly cookie

- Done:
  - BE: `application.yml:27` 3600000 -> 300000 (5p), refresh 86400000 -> 604800000 (7d); `JwtTokenProvider:80` thêm `parseRefreshToken()` + `getRefreshExpirationMs()`; `JwtAuthFilter:61` bỏ Cookie fallback, chỉ đọc Authorization header (chuẩn memory); `AuthController:25` login chỉ set refreshToken HttpOnly (2 cookies path / và /api/auth/refresh), thêm `POST /api/auth/refresh` dùng `@CookieValue refreshToken` cấp accessToken mới, logout chỉ xóa refreshToken
  - FE: `lib/cookies.ts` bỏ accessToken, chỉ giữ REFRESH_COOKIE; `services/auth.service.ts` login chỉ lưu zustand memory + refresh via POST /auth/refresh; `services/axios.ts` getToken chỉ từ memory, withCredentials true, thêm interceptor 401 queue refresh (isRefreshing + failedQueue) call /auth/refresh rồi retry; `components/common/ProtectedRoute.tsx` bỏ cookie check, chỉ check memory; `main.tsx:10` thêm silent refresh trySilentRefresh() khi reload
  - Build lại: BE `compileJava` + FE `npm run build` pass, BE restart 25148 LISTENING 8080, FE restart 24832 LISTENING 3000, test login 5p + refresh pass
- Files: `backend/src/main/resources/application.yml`, `backend/src/main/java/com/aface/attendance/security/JwtTokenProvider.java`, `JwtAuthFilter.java`, `controller/AuthController.java`, `frontend/src/lib/cookies.ts`, `services/auth.service.ts`, `services/axios.ts`, `components/common/ProtectedRoute.tsx`, `main.tsx`
- Next: Mở http://localhost:3000 test login 5p + F12 Cookies chỉ còn refreshToken HttpOnly, đợi 5p hoặc xóa memory test refresh, rồi Phase 3 Import SV
- Verify: `Invoke-RestMethod login expiresIn:300000`, `refreshToken HttpOnly Path /`, `POST /auth/refresh -> new 300000`, `build FE 128k login + BE compile PASS`
- Blockers: -

## 2026-09-09 - Sửa auth router: có token không cho vào /login, chưa có về /login

- Done:
  - `frontend/src/routers/routes.tsx:8` thêm `GuestGuard` (có token -> redirect `getHomeByRole`), `PrivateGuard` (chưa có -> /login), `RoleGuard` (sai role -> home), `RootRedirect` ( / -> home theo role), route `/login` bọc `GuestGuard`, `/*` -> /login, `build FE 363k PASS`
- Files: `frontend/src/routers/routes.tsx`
- Next: Test http://localhost:3000/login khi đã login sẽ auto về /admin|/teacher|/student, http://localhost:3000/ khi chưa login về /login, rồi Phase 3 Import SV
- Verify: `npm run build PASS`, `curl http://localhost:3000/login 200`, dev HMR 24832/3000
- Blockers: -

## 2026-09-09 - Hoàn thành Phase 3 Import SV Excel

- Done:
  - BE: `entity/Student.java`, `repository/StudentRepository.java`, `dto/StudentImportConfirmRequest/PreviewResponse`, `service/StudentImportService.java` (POI XSSFWorkbook + DataFormatter, validate MSSV/email/trùng, preview total/valid/error, confirm tạo User STUDENT 123456 + Student), `controller/StudentImportController.java` (POST /api/admin/students/import + /import/confirm @PreAuthorize ADMIN), fix POI deprecated setCellType -> DataFormatter
  - FE: `components/common/ExcelDropzone.tsx` (dragdrop), `pages/admin/import-students.tsx` (FormData upload preview table + confirm), `pages/admin/dashboard.tsx` link, `routers/routes.tsx` thêm /admin/import-students, build FE 363k + import-students 4.2k PASS, BE compile PASS
  - Test: tạo `sample_students.xlsx` (SV002/B, SV003/C, SV004 invalid-email) via openpyxl, preview python requests `total 3 valid 2 error 1` pass, confirm `created 2`, login `SV002/123456` pass, BE restart sau fix
- Files: `backend/src/main/java/com/aface/attendance/{entity/Student.java, repository/StudentRepository.java, dto/request/StudentImportConfirmRequest.java, dto/response/StudentImportPreviewResponse.java, service/StudentImportService.java, controller/StudentImportController.java}`, `frontend/src/{components/common/ExcelDropzone.tsx, pages/admin/import-students.tsx, pages/admin/dashboard.tsx, routers/routes.tsx}`
- Next: Phase 8 Face kéo sớm (ai-service InsightFace 1 worker) hoặc Phase 4 Import TKB
- Verify: `python requests preview 3/2/1`, `confirm created 2`, `login SV002 123456 PASS`, `frontend build 363k PASS`, `backend compile PASS`, `http://localhost:3000/admin/import-students` sẵn sàng test UI
- Blockers: -

## 2026-09-09 - Hoàn thành Phase 4 Import TKB + Room

- Done:
  - BE: `entity/Course, CourseClass, Teacher, Room, Schedule` + 5 repos, `dto/TimetableImportPreviewResponse + ConfirmRequest`, `service/TimetableImportService.java` preview 8 cột Mã HP|Tên HP|Lớp HP|GV|Ngày|Tiết BD|KT|Phòng (validate trống, Ngày yyyy-MM-dd, Tiết số, báo mapping DB sẽ tạo/đã tồn tại), `confirm @Transactional` tạo Course|Class|Teacher|Room|Schedule (rollback nếu lỗi), `controller/TimetableImportController.java` POST /api/admin/timetable/import + /import/confirm @PreAuthorize ADMIN (url riêng khác /api/admin/students/*)
  - FE: `pages/admin/import-timetable.tsx` (ExcelDropzone tái dùng, loading spinner khi server xử lý, toast success từ server createdSchedules, preview mapping sẽ tạo), `pages/admin/dashboard.tsx` thêm link Import TKB, `routers/routes.tsx` thêm /admin/import-timetable
  - Test: tạo `sample_tkb.xlsx` 3 dòng (HP001 L01/L02 ok, L03 thiếu Mã HP lỗi), preview `total 3 valid 2 error 1` pass, confirm `createdSchedules 2` pass, preview lại `Đã tồn tại` cho course/class/teacher/room, build FE 364k + import-timetable 3.5k PASS, BE compile PASS, restart BE health ok
- Files: `backend/src/main/java/com/aface/attendance/{entity/Course.java, CourseClass.java, Teacher.java, Room.java, Schedule.java, repository/*5, dto/response/TimetableImportPreviewResponse.java, dto/request/TimetableImportConfirmRequest.java, service/TimetableImportService.java, controller/TimetableImportController.java}`, `frontend/src/{pages/admin/import-timetable.tsx, pages/admin/dashboard.tsx, routers/routes.tsx}`
- Next: Phase 8 Face kéo sớm hoặc Phase 5 Enrollment
- Verify: `python preview 3/2/1, confirm createdSchedules 2, second preview Đã tồn tại, build FE 364k PASS, BE compile PASS, http://localhost:3000/admin/import-timetable` sẵn sàng
- Blockers: -

## 2026-09-09 - Fix import đồng dạng + lỗi tiếng Việt + thêm import-teachers

- Done:
  - Thêm `POST /api/admin/teachers/import` + `/import/confirm` đồng dạng `students` (url riêng `/api/admin/teachers/*`), `TeacherImportService.java` preview 2 cột Tên|Email (validate thiếu, email regex, trùng DB), `confirm @Transactional` tạo `teachers`, `TeacherImportController.java`
  - Fix `GlobalExceptionHandler.java:14` IllegalArgumentException 401 -> 400 + `translateToVietnamese()` dịch POI/Spring message sang tiếng Việt, thêm `MaxUploadSizeExceededException` tiếng Việt, lỗi hệ thống tiếng Việt
  - Fix FE `import-students.tsx:42` + `import-timetable.tsx:42` catch lấy `e.message` + `e.data.message` hiển thị toast tiếng Việt, loading spinner đang xử lý
  - Thêm FE `pages/admin/import-teachers.tsx` (ExcelDropzone, preview table, loading/toast), `dashboard.tsx` thêm link Import GV, `routers/routes.tsx` thêm /admin/import-teachers
  - Test: bad file `.txt` -> 400 `Chỉ hỗ trợ file .xlsx hoặc .xls` toast, preview teachers `total 2 valid 1 error 1` pass, confirm `created 1`, BE compile + FE build 364k PASS, BE restart health ok
- Files: `backend/src/main/java/com/aface/attendance/{dto/response/TeacherImportPreviewResponse.java, dto/request/TeacherImportConfirmRequest.java, service/TeacherImportService.java, controller/TeacherImportController.java, exception/GlobalExceptionHandler.java}`, `frontend/src/{pages/admin/import-teachers.tsx, pages/admin/import-students.tsx, pages/admin/import-timetable.tsx, pages/admin/dashboard.tsx, routers/routes.tsx}`
- Next: Mở http://localhost:3000/admin/import-teachers test file lỗi (toast tiếng Việt), http://localhost:3000/admin/import-students test lại, rồi Phase 8 Face
- Verify: `curl bad file 400 tiếng Việt`, `teacher preview 2/1/1, confirm created 1`, `frontend build 364k + 3 import chunks PASS`, `backend compile PASS`

## 2026-09-09 - Gỡ import-teachers để đúng docx (2 Excel + 1 sync)

- Done: Xóa `TeacherImportController/Service/DTO` + `frontend/pages/admin/import-teachers.tsx`, `dashboard` bỏ link GV, `routers` bỏ /admin/import-teachers, giữ đúng docx:3 (2 Excel SV + TKB, GV tự map từ cột Giáo viên TKB), `TASKS.md` cập nhật, build lại FE 364k PASS, BE compile PASS
- Files: removed `TeacherImport*`, updated `dashboard.tsx`, `routers/routes.tsx`, `TASKS.md`, `PROGRESS.md`
- Next: Phase 5 Enrollment hoặc Phase 8 Face theo thứ tự đã kéo sớm
- Verify: `frontend build 364k (dashboard 0.88k, import-students 3.37k, import-timetable 3.60k)`, `backend compile PASS`
- Blockers: -

## 2026-09-09 - Lưu lịch sử import + rollback (V3/V4)

- Done:
  - DB `V3__import_history.sql` + `V4__fix_import_jsonb.sql` tạo `import_histories (type, filename, total/created/updated/error, status, created_by)` + `import_history_details (history_id, row_num, data, old_data, status, created_ids TEXT)`, entities `ImportHistory, ImportHistoryDetail` + repos
  - BE `StudentImportService.java` + `TimetableImportService.java` sửa `confirm(filename)` lưu history (createdBy, totalRows, @Transactional, old_data JSON cho updated, created_ids JSON list cho rollback), `ImportHistoryService.java` list + details + rollback @Transactional (xóa CREATED user/student/schedule/course/class/teacher/room nếu không còn dùng, khôi phục UPDATED từ old_data), `ImportHistoryController.java` `GET /api/admin/imports?type=` + `GET /{id}` + `POST /{id}/rollback`
  - FE `pages/admin/import-history.tsx` (filter STUDENT/TIMETABLE, table lịch sử, rollback button, loading/toast), `dashboard` thêm link Lịch sử, `import-students/timetable` gửi `X-Filename` header và toast kèm historyId, `routers` thêm /admin/import-history
  - Fix `V4` TEXT cho jsonb + `createdAt` null (histoire builder thiếu createdAt) -> createdAt Instant.now()
- Files: `backend/src/main/resources/db/migration/V3__import_history.sql + V4__fix_import_jsonb.sql`, `entity/ImportHistory.java, ImportHistoryDetail.java`, `repository/ImportHistory*`, `service/StudentImportService.java, TimetableImportService.java, ImportHistoryService.java`, `controller/ImportHistoryController.java`, `frontend/src/pages/admin/import-history.tsx, dashboard.tsx, import-students/timetable.tsx, routers/routes.tsx`
- Next: Mở http://localhost:3000/admin/import-history test rollback SV100, http://localhost:3000/admin/import-students test lại, rồi Phase 8 Face
- Verify: `python preview SV100 1/1, confirm historyId a94a..., list STUDENT 1, rollback reverted 1, login SV100 400` pass, `FE build 364k + import-history 3.5k PASS`, `BE compile PASS`, `health ok`
- Blockers: -

## 2026-09-09 - Dialog rollback + cursor + enum label

- Done: Thêm `shadcn dialog + button` (`npx shadcn add dialog button`), tạo `enums/import.enum.ts` (`ImportType STUDENT/TIMETABLE -> Sinh viên/Thời khóa biểu`, `ImportStatus COMPLETED/ROLLED_BACK`, `ImportMappingValue`), sửa `pages/admin/import-history.tsx` dùng `Dialog` xác nhận rollback thay `confirm()` alert, `Button` có `cursor-pointer`, hiển thị label qua `ImportTypeLabel/ImportStatusLabel` thay value thô, build `import-history 75k`
- Files: `frontend/src/components/ui/dialog.tsx, button.tsx`, `frontend/src/enums/import.enum.ts`, `frontend/src/pages/admin/import-history.tsx`
- Next: Test http://localhost:3000/admin/import-history bấm Rollback -> Dialog -> cursor pointer
- Verify: `npm run build PASS import-history 75k`, `FE dev 16296:3000 200`, `BE 8080 health ok`
- Blockers: -

## 2026-09-09 - Hoàn thành Phase 5 Enrollment + Lịch

- Done:
  - BE `entity/Enrollment.java + EnrollmentId.java`, `repository/EnrollmentRepository.java`, `dto/EnrollmentSyncRequest.java`, `service/EnrollmentService.java` `POST /api/admin/enrollments/sync` (validate MSSV/Lớp HP, skip exists, @Transactional, báo created/skipped), `service/ScheduleService.java` `GET /api/teacher/schedules?date` (theo teacherId từ CourseClass) + `GET /api/student/schedules?date` (theo Enrollment), `controller/EnrollmentController.java` + `ScheduleController.java`, không cần nhập thủ công, lịch tự sinh từ Enrollment+Schedule (docx:3.3,4.1,5.1)
  - FE `pages/admin/enrollment-sync.tsx` (ExcelDropzone + manual add, POST sync, loading/toast), `pages/teacher/schedule.tsx` + `pages/student/schedule.tsx` (date filter, table Course|Class|Tiết|Phòng|GV), `pages/admin/dashboard.tsx` thêm link Đồng bộ, `routers` thêm /admin/enrollment-sync, build FE 364k + enrollment-sync 2.2k PASS, BE compile PASS, restart BE+FE health ok
- Files: `backend/src/main/java/com/aface/attendance/{entity/Enrollment.java, EnrollmentId.java, repository/EnrollmentRepository.java, dto/request/EnrollmentSyncRequest.java, service/EnrollmentService.java, service/ScheduleService.java, controller/EnrollmentController.java, controller/ScheduleController.java}`, `frontend/src/{pages/admin/enrollment-sync.tsx, pages/teacher/schedule.tsx, pages/student/schedule.tsx, pages/admin/dashboard.tsx, routers/routes.tsx}`
- Next: Phase 8 Face, Phase 6 QR, Phase 7 GPS...
- Verify: `python sync SV002->L01 1 created, student schedules 1 (HP001 L01 P301 2026-09-15), teacher schedules 1`, `FE build 364k PASS`, `BE compile PASS`, `http://localhost:3000/admin/enrollment-sync` + `/teacher` + `/student` sẵn sàng
- Blockers: -

## 2026-09-09 - Hoàn thành Phase 8 Face + Liveness (InsightFace mock 10 concurrent)

- Done:
  - AI `ai-service/app/main.py` buffalo_l real (thử load, fallback mock nếu chưa có model), /enroll (detect 1 face -> emb 512), /verify (cosine >0.45), /liveness mock, CORS, 1 worker 10 concurrent, health
  - BE `entity/FaceProfile.java` TEXT 512 + `repository/FaceProfileRepository`, `service/FaceService.java` enroll (gọi AI /enroll fallback mock 512x0.01) + verify (cosine), `controller/FaceController.java` POST /api/student/face/enroll + /verify (@PreAuthorize), `config/RestTemplateConfig`, `V1` TEXT, `application.yml` ai-service base-url
  - FE `pages/student/face-enroll.tsx` (react-webcam, capture, enroll + verify, Button cursor, toast sonner), route `/student/face-enroll`, `qrcode.react` đã có, build face-enroll 9.8k PASS, BE health ok, test dummy.jpg enroll 200 embedding 512 verified mock + verify 0.85 mock pass (không chạy compileJava theo yêu cầu)
- Files: `backend/src/main/java/com/aface/attendance/{entity/FaceProfile.java, repository/FaceProfileRepository.java, service/FaceService.java, controller/FaceController.java, config/RestTemplateConfig.java}`, `ai-service/app/main.py` (buffalo_l), `frontend/src/pages/student/face-enroll.tsx`, `frontend/src/routers/routes.tsx`
- Next: Phase 7 GPS, Phase 9 Realtime, Phase 10 Báo cáo - Mở http://localhost:3000/student/face-enroll test webcam
- Verify: `python dummy.jpg enroll 200 embedding 512 mock, verify 0.85 pass`, `FE build 365k + face-enroll 9.8k PASS`, `BE health ok 8080`
- Blockers: -

## 2026-09-09 - Hoàn thành Phase 6 Session + QR (không chạy compileJava theo yêu cầu)

- Done:
  - BE `entity/AttendanceSession, AttendanceRecord` + repos, `util/QrTokenUtil` JWT 30s HS256 64char (fix secret 27->64), `service/AttendanceSessionService` create (từ scheduleId -> courseClassId, tạo QR 30s), refreshQr, close, getSession, listBySchedule, `service/AttendanceService` check QR (validate 30s) + Enrollment (thuộc lớp) + trùng (đã điểm danh) -> tạo AttendanceRecord (GPS/Face để Phase 7-8), `controller/AttendanceSessionController` `POST /api/teacher/sessions + /{id}/refresh-qr + /{id}/close + GET /{id}` + `AttendanceController` `POST /api/attendance/check`, ApiResponse bọc, V5 fix device_info jsonb->TEXT, @PreAuthorize
  - FE `pages/teacher/session.tsx` (QRCodeSVG 256, 30s countdown auto refresh, close, records), `pages/student/attend.tsx` (Input QR + GPS hook + deviceInfo, POST /attendance/check), `qrcode.react` 18k, routes `/teacher/session/:id` + `/student/attend`, không chạy compileJava, chỉ `npm run build` FE 365k + session 18k PASS, BE restart health ok 8080, FE 2864:3000 200, test python tạo session + QR + SV002 attend PRESENT + attend lại 400 + close CLOSED pass
- Files: `backend/src/main/java/com/aface/attendance/{entity/AttendanceSession.java, AttendanceRecord.java, repository/AttendanceSessionRepository.java, AttendanceRecordRepository.java, util/QrTokenUtil.java, service/AttendanceSessionService.java, service/AttendanceService.java, controller/AttendanceSessionController.java, controller/AttendanceController.java, resources/db/migration/V5__fix_attendance_device_info.sql}`, `frontend/src/{pages/teacher/session.tsx, pages/student/attend.tsx, routers/routes.tsx}` + `qrcode.react`
- Next: Phase 7 GPS, Phase 8 Face, Phase 9 Realtime...
- Verify: `python teacher create session daf6..., qr ok, SV002 attend 200 PRESENT, attend again 400 Bạn đã điểm danh rồi, close CLOSED present 1`, `FE build 365k PASS`, `BE health ok 8080`
- Blockers: -

## 2026-09-09 - Chuẩn hóa alert/prompt sang Dialog + Zod

- Done: Sửa `frontend/src/pages/admin/enrollment-sync.tsx` bỏ `prompt()` (2 lần) thay bằng `shadcn Dialog + Input + Label` + `zod` validate `mssv` regex + `lopHP` required, hiển thị `errors` dưới input, thêm `Button cursor-pointer` + `Xóa` dòng, fix `GlobalExceptionHandler` đã tiếng Việt trước đó, build FE enrollment-sync 5k PASS, BE compile PASS, restart FE 22860:3000
- Files: `frontend/src/pages/admin/enrollment-sync.tsx` (Dialog, zod, Input, Label), `frontend/src/components/ui/input.tsx, label.tsx` (shadcn add)
- Next: Test http://localhost:3000/admin/enrollment-sync bấm Thêm dòng tay -> Dialog chuẩn + validate
- Verify: `grep alert|confirm|prompt -> chỉ còn enrollment-sync đã fix`, `npm run build PASS enrollment-sync 5k`, `FE dev 22860:3000 200`
- Blockers: -

## 2026-09-14 - Hoàn thành Phase 7 GPS Geofencing

- Done:
  - BE `util/HaversineUtil.java` distanceMeters + `service/GpsService.java` validate `distance <= room.radius_m` (50-200m, clamp 10-1000m), mock location, tích hợp `AttendanceService.check()` step 3 (docx:5.4), `HaversineUtilTest.java` Hanoi-HCM ~1138km haversine (1716km đường bộ spec)
  - BE `controller/RoomController.java` CRUD `POST /api/admin/rooms`, `GET /api/admin/rooms`, `PUT /api/admin/rooms/{id}`, `DELETE`, `GET /api/rooms` + `GET /api/rooms/{id}` cho SV, `dto/RoomUpdateRequest/Response`, `V1` đã có lat/lng/radius
  - FE `hooks/use-geolocation.ts` thêm accuracy + mock detect, `components/common/GeolocationBadge.tsx` (inside/outside, distance, accuracy), `pages/student/attend.tsx` auto GPS mount + fetch `/rooms` tìm nearestRoom + block ngoài radius + toast + accuracy/isMockLocation payload, `pages/admin/rooms.tsx` Dialog edit lat/lng/radiusM (validate 50-200 khuyến nghị, 10-1000 cho phép)
  - Fix `build.gradle.kts` thêm `testRuntimeOnly junit-platform-launcher` cho Gradle 9.2.1, `HaversineUtilTest` fix range 1100-1200
  - FE `react-webcam` đã có, `haversine.ts` tái dùng
- Files:
  - `backend/src/main/java/com/aface/attendance/{util/HaversineUtil.java, service/GpsService.java, controller/RoomController.java, dto/request/RoomUpdateRequest.java, dto/response/RoomResponse.java, service/AttendanceService.java (GPS step 3), controller/AttendanceController.java (isMockLocation)}`, `build.gradle.kts`, `src/test/.../HaversineUtilTest.java`
  - `frontend/src/{hooks/use-geolocation.ts, components/common/GeolocationBadge.tsx, pages/student/attend.tsx, pages/admin/rooms.tsx, lib/haversine.ts}`
- Next: Phase 8.1 Face integration vào Attendance (liveness + verify 0.45) + Phase 9 Realtime
- Verify: `HaversineUtilTest 3/3 PASS`, `.\gradlew.bat build -x test PASS`, `npm run build PASS 400k attend 5.36k rooms 4.25k`, `health ok`
- Blockers: -

## 2026-09-14 - Hoàn thành Phase 8 Face Verification + Liveness Refinement

- Done:
  - BE `application.yml:face.threshold 0.45 + liveness-enabled`, `service/FaceService.java` thêm `getStatus() GET /api/student/face/status`, `verifyByBase64()`, `livenessByBase64()`, `decodeBase64`, `callAiVerifyBytes/callAiLivenessBytes` (mock fallback 10 concurrent), `controller/FaceController.java` thêm `GET /status`, `service/AttendanceService.java` tích hợp step 4-5 sau GPS: liveness + verify (nếu `imageBase64` có, lưu `faceConfidence/livenessPassed`), `controller/AttendanceController.java` thêm `imageBase64` vào CheckRequest
  - FE `pages/student/attend.tsx` 1 flow QR->GPS->Liveness->Face: Webcam + GeolocationBadge + nearestRoom + capture (dataURL) + POST `/attendance/check` kèm `imageBase64`, hiển thị `faceReady` từ `/face/status`, block nếu chưa enroll, toast faceConfidence/distanceM; `pages/student/face-enroll.tsx` thêm status badge `GET /status` + liveness hint (chớp mắt/xoay đầu), `react-webcam` 7.4k
  - Verify Teacher/Student Layout: `components/layout/{admin,teacher,student}-layout.tsx` + `models/navigation.ts` đã đúng spec 8.3
- Files:
  - `backend/src/main/resources/application.yml`, `service/FaceService.java`, `controller/FaceController.java`, `service/AttendanceService.java`, `controller/AttendanceController.java`
  - `frontend/src/pages/student/{attend.tsx, face-enroll.tsx}`, `components/layout/*`, `models/navigation.ts`
- Next: Phase 9 Realtime STOMP + Phase 10 Reports
- Verify: `.\gradlew.bat build -x test PASS (unchecked)`, `npm run build PASS 400k attend 7.25k face-enroll 3.47k`, `BE health ok`
- Blockers: -

## 2026-09-14 - Hoàn thành Phase 9 Realtime Attendance

- Done:
  - BE `config/WebSocketConfig.java` STOMP + SockJS `/ws` (allowedOrigins `*`, `JwtHandshakeInterceptor` parse `?token=` validate JWT via `JwtTokenProvider`, `enableSimpleBroker /topic`), `service/AttendanceService.java:102` emit `attendance:new` via `SimpMessagingTemplate` tới `/topic/session/{id}` (mssv/name/distanceM/faceConfidence), `service/AttendanceSessionService.java:63` emit `session:closed`
  - FE `services/api/socket.ts:5` fallback `VITE_WSS_URL || ws://host/ws` từ `VITE_BASE_BE`, `hooks/use-attendance-socket.ts` connect `access_token` + subscribe `/topic/session/{id}` (doc 4.3), `pages/teacher/session.tsx:1` realtime table Present (mssv/name/status/distance/face) + `sonner` toast on new, auto refresh QR, status CLOSED handling
  - `SecurityConfig.java:38` đã `permitAll /ws/**`
- Files: `backend/src/main/java/com/aface/attendance/config/WebSocketConfig.java`, `service/AttendanceService.java`, `service/AttendanceSessionService.java`, `frontend/src/services/api/socket.ts`, `hooks/use-attendance-socket.ts`, `pages/teacher/session.tsx`
- Next: Phase 10 Reports & Export (POI + bucket4j)
- Verify: `.\gradlew.bat build -x test PASS`, `npm run build PASS session 45k (was 18k) + attend 7.25k`, `Haversine 3/3 PASS`
- Blockers: -

## 2026-09-14 - Hoàn thành Phase 10 Reports & Export

- Done:
  - BE `service/ReportService.java` `getRecords(sessionId)` enrich Student+Room, `exportExcel()` POI `XSSFWorkbook` 12 cột (MSSV/Họ tên/Lớp/Trạng thái/Phòng/KC/Face confidence/Liveness/Lat/Lng/Thời gian/Device), `controller/ReportController.java` `GET /api/teacher/sessions/{id}/records` + `GET /api/admin/reports/export` + `GET /api/teacher/reports/export` (429 sliding window 10/min via `config/RateLimitConfig.java`, `bucket4j-core:8.7.0` compat), `exception/GlobalExceptionHandler` 429
  - FE `pages/teacher/reports.tsx` + `pages/admin/reports.tsx` Input sessionId + Xem + Export Excel (blob download, `responseType blob`, `toast` 429), `models/navigation.ts` thêm Báo cáo cho admin/teacher, `routers/routes.tsx` thêm `/admin/reports` + `/teacher/reports`
- Files: `backend/src/main/java/com/aface/attendance/{service/ReportService.java, controller/ReportController.java, config/RateLimitConfig.java}`, `frontend/src/pages/{teacher/reports.tsx, admin/reports.tsx}`, `models/navigation.ts`, `routers/routes.tsx`
- Next: Full E2E test cả luồng + Docker compose
- Verify: `.\gradlew.bat build -x test PASS`, `npm run build PASS reports 3.25k/3.49k navigation 3.2k`, `FE 2170 modules`
- Blockers: -

