# UI Reuse Skill

## Nguyên tắc

Luôn ưu tiên tái sử dụng UI component đã có trong dự án.

## Dialog

Không dùng alert() trong UI.

Khi cần hiển thị thông tin hoặc thao tác:

- Tìm Dialog/Modal hiện có.
- Dùng lại component đó.
- Nếu chưa có, kiểm tra thư viện UI trước khi tự tạo.
- Chỉ tạo Dialog mới nếu thực sự cần.

## Button mở Dialog

Các thao tác có thể thực hiện bằng nút nên mở Dialog hoặc giao diện thao tác phù hợp.

Ví dụ:

- "Thêm công cụ" → nút mở Dialog.
- "Chỉnh sửa" → nút mở Dialog.
- "Xác nhận xóa" → Dialog xác nhận.
- "Xem chi tiết" → Dialog hoặc Drawer.
- "Cấu hình" → Dialog nếu ít nội dung, page nếu nhiều nội dung.

## Tránh

- alert()
- prompt()
- confirm()
- Tạo modal riêng khi đã có Dialog chung.
- Tạo page mới chỉ để chứa một form nhỏ.
- Tạo component trùng chức năng.
- Tự ý thay đổi toàn bộ UI khi chỉ cần sửa một thao tác.

## Khi cần page mới

Nếu chức năng có nhiều bước hoặc cần URL riêng:

- Đề xuất page mới.
- Hỏi người dùng trước khi code.
