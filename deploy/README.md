# CD cho AFace trên VPS Ubuntu

Mỗi workflow CI trên nhánh dev gọi deploy.yml sau khi đẩy thành công image của chính nó lên GHCR. Pull request và Run workflow chỉ kiểm thử và build. Hai dịch vụ phát hành độc lập, vì vậy thay đổi đồng thời phải tương thích với bản cũ của dịch vụ còn lại. PostgreSQL, Nginx và Desktop giữ nguyên. Có thể gián đoạn trong lúc thay container.

## 1. Chuẩn bị VPS một lần

Giữ nguyên phiên SSH đang mở. Trong VPS, kiểm tra dấu vân tay công khai của máy chủ và cấu hình Compose.

```bash
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
cd /opt/aface
docker compose config --quiet
docker compose ps
```

Root cần đăng nhập ghcr.io với quyền đọc package. File /opt/aface/docker-compose.yml phải có healthcheck cho backend và ai-service. Giữ mỗi biến BACKEND_TAG và AI_TAG đúng một dòng trong /opt/aface/.env theo dạng KEY=sha-... với đủ 40 ký tự hex, không thêm dấu nháy. Đảm bảo tag trùng bản đang chạy và giữ lại image cũ. Không đưa .env trên VPS vào Git.

## 2. Cài khóa triển khai từ Windows

Từ PowerShell trong repo backend, dùng Node và Windows OpenSSH. Mặc định kết nối root@221.121.0.20 cổng 22. Nếu dùng host hoặc cổng khác, đặt VPS_HOST hoặc VPS_PORT trong PowerShell và GitHub Actions Variables cùng giá trị.

```powershell
node .\deploy\setup.cjs
```

Lần đầu SSH, đối chiếu SHA256 với kết quả ở VPS trước khi chấp nhận. Nếu khác, dừng và kiểm tra IP. Nhập mật khẩu root ngay trong cửa sổ SSH nếu được hỏi.

Script tạo khóa riêng ở $HOME\.ssh\aface_cd, cài /usr/local/bin/aface-deploy và thêm khóa công khai có giới hạn lệnh vào /root/.ssh/authorized_keys. Khóa này chỉ chạy check hoặc deploy hai service theo SHA. Script giữ các khóa khác. Chạy lại khi cập nhật deploy.sh. Đợi dòng AFace SSH OK.

## 3. Cấu hình GitHub

Mở [Actions Secrets](https://github.com/Trungduzi/attendance/settings/secrets/actions) và tạo hai repository secrets.

- VPS_HOST_KEY lấy phần sau dấu bằng của dòng VPS_HOST_KEY=ssh-ed25519 ... do setup in ra. Đây là khóa công khai của máy chủ.
- VPS_SSH_KEY lấy toàn bộ khóa riêng chuyên dùng cho CD. Chạy lệnh sau để chép vào clipboard rồi dán thẳng vào GitHub. Không gửi qua chat, không thêm khóa vào repo.

```powershell
Get-Content -Raw "$HOME\.ssh\aface_cd" | Set-Clipboard
```

Sau khi dán, xóa clipboard bằng `Set-Clipboard -Value ' '` và xóa mục khóa trong lịch sử clipboard nếu đang bật. Chỉ cấp quyền sửa workflow cho người tin cậy. Nên bảo vệ nhánh dev và yêu cầu duyệt thay đổi workflow.

Trong [Actions Variables](https://github.com/Trungduzi/attendance/settings/variables/actions), tạo repository variable `AFACE_CD` bằng `true` để bật. Đặt `false` để tạm ngừng các lượt deploy kế tiếp. Cổng SSH phải nhận được kết nối từ GitHub runner. Không cần cổng web 80/443 để chạy CD.

## 4. Phát hành

Repo hiện có nhiều thay đổi độc lập. Chỉ đưa các file CD vào commit. Kiểm tra danh sách staged trước khi commit.

```powershell
git add -- .github/workflows/backend.yml .github/workflows/ai-service.yml .github/workflows/deploy.yml deploy/.gitattributes deploy/deploy.sh deploy/setup.cjs deploy/test.sh deploy/README.md
git diff --cached --stat
git commit -m "Deploy tested AFace images to VPS over restricted SSH"
git push origin trungduzi
```

Mở PR từ trungduzi vào dev. Merge lần đầu sẽ kích hoạt cả hai workflow vì cả hai file CI thay đổi. Nếu chưa muốn phát hành ngay, giữ AFACE_CD tắt. Bật biến sau khi merge chỉ áp dụng cho những lần push phù hợp tiếp theo.

## 5. Xác nhận và xử lý lỗi

Trong Actions kiểm tra job deploy. Trên VPS chạy:

```bash
cd /opt/aface
docker compose ps
grep -E '^(BACKEND_TAG|AI_TAG)=' .env
curl -fsS -H 'Host: aface.intern.id.vn' http://127.0.0.1/api/health
docker compose exec backend curl -fsS http://ai-service:8001/health
```

Nếu đổi cấu hình Nginx sang HTTPS, dùng URL HTTPS phù hợp. Script khóa cập nhật bằng flock và chỉ ghi tag sau khi container healthy. Kéo image lỗi thì dừng trước khi thay container. Lỗi khởi động sẽ thử khôi phục image cũ. Kiểm tra log khi gặp lỗi, nhất là nếu SSH bị ngắt. Rollback image không hoàn tác migration Flyway. Sao lưu database trước migration phá vỡ tương thích.

Nếu GHCR từ chối tải, kiểm tra quyền và hạn token trên VPS. Khi thu hồi CD, tắt biến, xóa hai secrets và gỡ riêng dòng khóa aface-cd trong authorized_keys. Giữ nguyên khóa SSH quản trị.

## Kiểm thử cục bộ

Chạy `bash deploy/test.sh` trong Linux hoặc WSL để giả lập Docker, không cần truy cập VPS. Dùng actionlint để kiểm tra ba file workflow.

## Bộ nhớ hội thoại AFace

Backend mặc định giữ 10 chủ đề gần nhất trong RAM, tối đa 5.000 phiên. Mỗi lần đăng nhập tạo phiên chat mới. Các tab chung phiên đăng nhập dùng chung bộ nhớ. Sau 30 phút không trò chuyện, phiên hết hạn. Trợ lý chỉ ghi nhãn chủ đề, không ghi câu hỏi gốc, MSSV hoặc hồ sơ. Gõ “Tóm tắt cuộc trò chuyện” để kiểm tra.

Docker Compose ở gốc repo đã bật Redis. Nếu VPS dùng Compose riêng, thêm dịch vụ sau dưới `services` trên cùng mạng nội bộ với backend. Nếu đã có Redis thì dùng dịch vụ hiện có. Không cần công khai cổng 6379.

```yaml
  redis:
    image: redis:7-alpine
    restart: unless-stopped
    command: ["redis-server", "--save", "", "--appendonly", "no"]
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 3s
      retries: 5
```

Thêm vào `backend.environment` nếu đang dùng dạng ánh xạ.

```yaml
      APP_ASSISTANT_REDIS_ENABLED: "true"
      SPRING_DATA_REDIS_HOST: redis
```

Sau khi triển khai image có bộ nhớ, kiểm tra cấu hình rồi khởi chạy Redis và áp dụng biến môi trường cho backend. Lệnh cuối có thể làm gián đoạn backend trong lúc thay container.

```bash
cd /opt/aface
docker compose config --quiet
docker compose up -d --wait redis
docker compose exec redis redis-cli ping
docker compose up -d --no-deps --wait backend
```

Redis trả về `PONG` khi sẵn sàng. Nếu mất kết nối, phiên bị ảnh hưởng dùng bộ nhớ trong tiến trình cho tới khi hết hạn. Chế độ này không đồng bộ giữa các bản sao backend và có thể mất ngữ cảnh khi khởi động lại. Việc cập nhật image qua CD không tự thay nội dung file Compose trên VPS.
