---
name: api-response-toast
description: Quy tắc bắt buộc về chuẩn ApiResponse ở Backend và cơ chế Axios Global Interceptor + Sonner Toast ở Frontend. Đảm bảo API response thống nhất, message tiếng Việt, data luôn tồn tại và tránh Toast trùng lặp.
---

# Skill: ApiResponse + Sonner Toast

## Mục tiêu

Skill này quy định cách Backend trả API response và cách Frontend xử lý thông báo từ API.

Mục tiêu chính:

- Mọi API Backend sử dụng `ApiResponse`.
- Response luôn có `status`, `message`, `data`, `timestamp`.
- Key `data` luôn tồn tại, không tồn tại để giá trị là `null`.
- `message` phải là message nghiệp vụ bằng tiếng Việt.
- Không expose HTTP status hoặc technical exception cho người dùng.
- Frontend sử dụng Axios client chung của project.
- Global Axios Interceptor chịu trách nhiệm hiển thị Sonner Toast.
- Không tạo Toast trùng lặp ở Page, Component, Hook hoặc Service.
- Message chi tiết phải được Backend cung cấp thông qua `ApiResponse.message`.

---

# 1. Backend API Response

Mọi API Backend phải trả response theo format `ApiResponse`.

Format chuẩn:

```json
{
  "status": 200,
  "message": "Thao tác thành công",
  "data": {},
  "timestamp": "2026-09-09T17:00:00"
}
```
