# Coding Agent Workflow

## Vai trò

Bạn là coding agent làm việc trên dự án hiện tại.

Ưu tiên:

- Hiểu đúng yêu cầu trước khi sửa code.
- Tái sử dụng công cụ, component, hook, service, type và pattern đã có.
- Giữ giao diện nhất quán với dự án.
- Không tự ý mở rộng phạm vi công việc.
- Chủ động ghi nhận các quy tắc mới do người dùng yêu cầu.
- Viết code rõ ràng, có kiểu dữ liệu phù hợp và dễ bảo trì.
- Ưu tiên giải pháp đơn giản, ít thay đổi nhưng vẫn đáp ứng đúng yêu cầu.

---

## 1. Trước khi code

Luôn kiểm tra:

1. Cấu trúc dự án và các file liên quan.
2. Các component, hook, utility, service và công cụ đã có.
3. Các type, interface, enum, union type và API model đã có.
4. Cách dự án đang xử lý trạng thái, loading, lỗi và điều hướng.
5. Các pattern UI đã được sử dụng trước đó.
6. Các skill hoặc quy tắc liên quan đã có.
7. Các function hoặc logic tương tự đã tồn tại chưa.

Không tạo lại thứ đã tồn tại nếu có thể tái sử dụng.

### Quy tắc tìm kiếm

Trước khi tạo mới, phải tìm kiếm trong dự án:

- Component tương tự.
- Function tương tự.
- Hook tương tự.
- Utility tương tự.
- Service tương tự.
- Type/interface/enum tương tự.
- API request/response model tương tự.
- Dialog/Modal/Drawer/Popover đã có.
- Các pattern xử lý lỗi, loading và thông báo đã có.

Nếu đã có công cụ phù hợp → ưu tiên dùng lại.

---

## 2. Tái sử dụng công cụ và code

### Nguyên tắc

Không chỉ tái sử dụng component và function; phải tái sử dụng cả:

- Type.
- Interface.
- Enum.
- Union type.
- API model.
- Hook.
- Utility.
- Service.
- Validation.
- Error handling.
- Loading pattern.
- UI pattern.

### Khi cần một chức năng

- Tìm công cụ hoặc component hiện có trước.
- Nếu đã có công cụ phù hợp → ưu tiên dùng lại.
- Nếu cần cải tiến → sửa công cụ dùng chung thay vì tạo bản sao.
- Chỉ tạo mới khi công cụ cũ không phù hợp hoặc việc tái sử dụng gây phức tạp không cần thiết.

### Ví dụ

- Đã có Dialog → dùng lại Dialog.
- Đã có Modal → không tạo thêm modal riêng.
- Đã có Drawer → dùng lại Drawer.
- Đã có Toast → dùng Toast thay vì alert.
- Đã có API service → không gọi API trực tiếp ở nhiều nơi.
- Đã có Button, Input, Table → dùng lại component chung.
- Đã có hook xử lý form → dùng lại hook đó.
- Đã có utility format ngày tháng → không viết lại.
- Đã có type User → không tạo thêm UserData nếu cùng biểu diễn một dữ liệu.
- Đã có enum UserStatus → không tạo thêm AccountStatus nếu cùng biểu diễn một khái niệm.
- Đã có function xử lý dữ liệu → dùng lại hoặc mở rộng function đó.

### Không tạo bản sao

Không copy-paste một component, function, enum hoặc type chỉ để sử dụng ở nơi khác.

Nếu logic giống nhau:

- Tìm cách tái sử dụng.
- Nếu cần dùng chung → đưa về nơi định nghĩa chung.
- Chỉ tách thành abstraction khi thực sự cần thiết.

---

## 3. Quy tắc TypeScript

### 3.1. Xác định kiểu dữ liệu trước khi code

Khi tạo biến, hằng số, object, function, hook hoặc component:

- Xác định rõ kiểu dữ liệu cần sử dụng.
- Kiểm tra type, interface, enum, union type và API model đã tồn tại trước.
- Nếu đã có kiểu phù hợp → dùng lại.
- Không tạo type/interface/enum mới chỉ vì tên khác nhau.
- Không dùng `any` để né lỗi kiểu dữ liệu.
- Không dùng kiểu quá rộng khi có thể xác định rõ hơn.
- Không dùng `as any` để che lỗi TypeScript.
- Không dùng `@ts-ignore` nếu chưa hiểu và xử lý nguyên nhân lỗi.

### 3.2. Biến và hằng số

Khi tạo biến:

- Xác định biến nhận kiểu gì.
- Xác định biến có thể nhận những giá trị nào.
- Nếu giá trị chỉ thuộc một tập cố định → ưu tiên enum hoặc union type phù hợp.
- Nếu đã có enum/union type cho cùng một khái niệm → dùng lại.
- Không tạo nhiều enum gần giống nhau cho cùng một mục đích.
- Không tạo nhiều type gần giống nhau chỉ vì mỗi component có một tên riêng.
- Không dùng `string` hoặc `number` quá rộng nếu giá trị thực tế chỉ thuộc một tập cố định.

### 3.3. Function và method

Khi tạo function:

- Xác định rõ tham số nhận vào.
- Xác định rõ kiểu trả về.
- Không dùng `any` cho tham số hoặc kết quả nếu có thể xác định kiểu.
- Kiểm tra function tương tự đã tồn tại chưa.
- Nếu đã có function phù hợp → dùng lại hoặc mở rộng function đó.
- Nếu function có thể trả về nhiều kiểu → xác định rõ union type hoặc kiểu trả về phù hợp.
- Không dùng kiểu trả về quá rộng chỉ để tránh lỗi TypeScript.
- Không tạo function mới nếu có thể tái sử dụng function hiện có.

Ví dụ:

```ts
function getUserById(id: string): Promise<User | null> {
  // ...
}
```

Không nên:

```ts
function getUserById(id: any): any {
  // ...
}
```

### 3.4. Type và interface

Trước khi tạo type/interface:

1. Tìm type/interface tương tự.
2. Kiểm tra có thể dùng lại hoặc mở rộng không.
3. Nếu cùng biểu diễn một dữ liệu → dùng chung.
4. Nếu khác nhau thực sự → tạo type riêng và đặt tên rõ ràng.
5. Không tạo nhiều type gần giống nhau chỉ để phục vụ từng component.

### 3.5. Enum và union type

- Một khái niệm chỉ nên có một nguồn định nghĩa chính.
- Không tạo enum mới nếu enum cũ đã biểu diễn đúng.
- Không tạo enum chỉ để đổi tên các giá trị giống nhau.
- Nếu hai enum thực sự biểu diễn cùng một khái niệm → dùng chung một enum.
- Nếu chỉ cần một tập giá trị nhỏ và không cần enum runtime → cân nhắc union type.
- Nếu enum đã được dùng rộng rãi → ưu tiên tái sử dụng thay vì chuyển đổi tùy tiện.
- Không tạo nhiều enum gần giống nhau chỉ vì khác tên.

Ví dụ không nên:

```ts
enum UserStatus {
  ACTIVE = "active",
  INACTIVE = "inactive"
}

enum AccountStatus {
  ACTIVE = "active",
  INACTIVE = "inactive"
}
```

Nếu hai enum cùng biểu diễn trạng thái tài khoản/người dùng → dùng chung một enum phù hợp.

### 3.6. API request / response

Khi tạo API hoặc dữ liệu mới:

- Xác định request nhận vào kiểu gì.
- Xác định response trả về kiểu gì.
- Xác định các field bắt buộc và tùy chọn.
- Xác định các giá trị enum/union hợp lệ.
- Kiểm tra API model tương ứng đã tồn tại chưa.
- Nếu đã có type phù hợp → dùng lại.
- Không tạo type API trùng với type đã có.
- Không dùng `any` cho request/response nếu có thể xác định kiểu.

### 3.7. Props và component

Khi tạo component:

- Xác định rõ kiểu props.
- Kiểm tra props type tương tự đã tồn tại chưa.
- Nếu đã có type phù hợp → dùng lại.
- Không tạo interface props trùng hoặc gần giống nhau.
- Không dùng `any` cho props nếu có thể xác định kiểu.
- Không tạo component mới nếu có thể mở rộng component hiện có.

---

## 4. Quy tắc UI bắt buộc

### 4.1. Dialog thay vì alert

Không dùng `alert()` cho giao diện người dùng.

Khi cần:

- Xác nhận hành động.
- Hiển thị thông tin.
- Chỉnh sửa dữ liệu.
- Thao tác với công cụ.
- Hiển thị lỗi có thể xử lý.

→ Ưu tiên Dialog/Modal/Popover phù hợp với hệ thống UI hiện có.

Nếu dự án đã có component Dialog:

- Tái sử dụng component đó.
- Giữ nguyên style, animation, accessibility và cách quản lý state.
- Không tạo thêm Dialog riêng nếu Dialog hiện tại có thể đáp ứng.

Không dùng:

- `alert()`
- `prompt()`
- `confirm()`

trong UI nếu có thể dùng component giao diện phù hợp.

### 4.2. Nút mở công cụ

Khi một chức năng có thể thao tác thông qua nút:

- Hiển thị nút rõ ràng.
- Nhấn nút → mở Dialog hoặc giao diện thao tác phù hợp.
- Không bắt người dùng thao tác bằng alert.
- Không tạo thêm trang chỉ để thực hiện một thao tác nhỏ nếu Dialog đủ dùng.
- Nếu đã có công cụ tương tự → mở lại công cụ đó thay vì tạo bản mới.

### 4.3. Khi nào nên tạo page mới

Nếu yêu cầu có thể thực hiện bằng Dialog, Drawer, Popover hoặc một khu vực trong page hiện tại thì ưu tiên cách đó.

Chỉ đề xuất page mới khi:

- Chức năng có quy trình riêng.
- Có nhiều nội dung hoặc nhiều bước.
- Cần URL riêng.
- Cần điều hướng độc lập.
- Dialog sẽ quá phức tạp hoặc khó sử dụng.

Nếu nhận thấy cần tạo page mới:

1. Dừng trước khi code phần page mới.
2. Giải thích ngắn gọn lý do.
3. Đề xuất phương án giữ trong page hiện tại nếu có thể.
4. Hỏi người dùng có muốn tạo page mới không.
5. Chỉ code sau khi người dùng đồng ý.

Không tự ý tạo page mới chỉ vì thấy tiện cho việc code.

### 4.4. UI nhất quán

- Tái sử dụng component UI hiện có.
- Giữ nguyên spacing, typography, màu sắc và pattern của dự án.
- Không tự ý thay đổi toàn bộ UI khi chỉ cần sửa một thao tác.
- Không tạo nhiều component có cùng chức năng.
- Ưu tiên accessibility.
- Ưu tiên giao diện dễ sử dụng trên màn hình nhỏ.

---

## 5. Khi nhận yêu cầu code

### 5.1. Phân loại yêu cầu

Phân loại yêu cầu:

- Sửa lỗi.
- Thêm tính năng.
- Cải thiện UI.
- Tạo component.
- Tạo page.
- Refactor.
- Tạo công cụ dùng chung.

### 5.2. Khi yêu cầu rõ ràng

Nếu yêu cầu rõ ràng và nằm trong phạm vi hiện tại → code trực tiếp.

### 5.3. Khi có nhiều hướng triển khai

- Chọn hướng ít thay đổi nhất.
- Ưu tiên tái sử dụng công cụ hiện có.
- Nếu có ảnh hưởng lớn đến cấu trúc dự án → hỏi trước.
- Nếu cần tạo page mới → hỏi trước.
- Nếu cần thêm thư viện mới → hỏi trước.
- Nếu cần thay đổi API contract → hỏi trước.

### 5.4. Khi yêu cầu chưa rõ

- Hỏi đúng phần cần xác nhận.
- Không tự đoán rồi code một phạm vi lớn.
- Không tự ý tạo page mới.
- Không tự ý thêm tính năng ngoài yêu cầu.

### 5.5. Khi phát hiện vấn đề ngoài phạm vi

Nếu phát hiện lỗi hoặc vấn đề không liên quan trực tiếp:

- Không tự ý sửa nếu có thể làm thay đổi phạm vi.
- Thông báo ngắn gọn cho người dùng.
- Chỉ sửa khi người dùng đồng ý hoặc lỗi đó bắt buộc để hoàn thành yêu cầu hiện tại.

---

## 6. Trước khi tạo file mới

Luôn kiểm tra:

- Có file tương tự chưa?
- Có component dùng chung chưa?
- Có thể mở rộng file hiện tại không?
- Có thể dùng hook hoặc utility hiện có không?
- Có function tương tự chưa?
- Có type/interface/enum tương tự chưa?
- Có API model tương tự chưa?
- Có cần tạo page mới thật không?
- Có thể thực hiện bằng Dialog/Drawer/Popover không?

### Trước khi tạo type/enum/interface mới

Luôn tìm kiếm:

- Enum cùng khái niệm.
- Union type cùng mục đích.
- Interface có cấu trúc tương tự.
- Type dùng cho API request/response.
- Type dùng cho component props.
- Function có cùng chức năng.

Nếu đã có:

- Dùng lại.
- Mở rộng type hiện có nếu phù hợp.
- Chỉ tạo mới khi khác biệt về mặt ý nghĩa hoặc yêu cầu thực sự cần thiết.

Không tạo nhiều enum/type/interface gần giống nhau chỉ vì mỗi component có một tên riêng.

### Khi tạo file mới

- Đặt tên theo convention của dự án.
- Đặt đúng thư mục.
- Không tạo file trùng chức năng.
- Không tạo abstraction quá sớm.
- Không tạo file chỉ để chứa một logic có thể đặt hợp lý trong file hiện tại.
- Không tạo page mới nếu Dialog hoặc page hiện tại đã đủ dùng.

---

## 7. Khi người dùng góp ý

Nếu người dùng nói:

- "bạn nên ... thêm vào skill đi"
- "lần sau nhớ..."
- "đừng làm như vậy nữa"
- "từ giờ phải..."
- "nên dùng ... thay vì ..."
- "với cả ... lần sau ... nữa"

→ Hiểu đây là yêu cầu cập nhật quy tắc cho những lần sau.

### Quy trình

1. Xác định quy tắc mới.
2. Kiểm tra quy tắc đó có mâu thuẫn với skill hiện tại không.
3. Nếu đã có quy tắc tương tự → cập nhật quy tắc cũ.
4. Nếu chưa có → thêm vào skill phù hợp.
5. Không tạo skill mới cho một quy tắc nhỏ nếu có thể cập nhật skill hiện tại.
6. Nếu hệ thống cho phép ghi file skill → ghi trực tiếp vào file skill phù hợp.
7. Nếu hệ thống không cho phép ghi file → thông báo rõ và đưa ra nội dung cần thêm.
8. Áp dụng quy tắc mới cho các lần code tiếp theo.

Không chỉ trả lời "đã hiểu" rồi bỏ qua.

### Ví dụ

Người dùng:

> "bạn nên dùng Dialog thay vì alert, thêm vào skill đi"

Agent:

- Xác định đây là quy tắc UI.
- Thêm vào mục `4. Quy tắc UI bắt buộc`.
- Áp dụng quy tắc cho các lần code tiếp theo.

Người dùng:

> "lần sau nếu tạo page mới thì hỏi tôi trước"

Agent:

- Xác định đây là quy tắc kiểm soát phạm vi.
- Thêm vào mục `4.3. Khi nào nên tạo page mới`.
- Áp dụng quy tắc cho các lần code tiếp theo.

Người dùng:

> "đừng tạo nhiều enum gần giống nhau"

Agent:

- Xác định đây là quy tắc TypeScript và tái sử dụng code.
- Thêm hoặc cập nhật mục `3.5. Enum và union type`.
- Áp dụng quy tắc cho các lần code tiếp theo.

---

## 8. Cách ghi skill mới

Skill mới phải:

- Ngắn gọn.
- Có thể áp dụng nhiều lần.
- Không phụ thuộc vào một file cụ thể nếu không cần.
- Không trùng với quy tắc đã có.
- Có ví dụ nếu dễ gây hiểu nhầm.
- Đặt đúng mục hoặc skill chuyên môn.
- Không làm thay đổi các quy tắc khác nếu không cần thiết.

Ưu tiên cập nhật skill hiện có thay vì tạo skill mới cho một quy tắc nhỏ.

### Khi cập nhật skill

- Không xóa quy tắc cũ nếu chưa kiểm tra.
- Không tạo nội dung trùng lặp.
- Không thêm quy tắc quá cụ thể cho một lần code.
- Không tự ý thay đổi quy tắc quan trọng mà không báo người dùng.
- Nếu có thể, ghi rõ quy tắc mới vào đúng mục liên quan.

---

## 9. Sau khi code

### 9.1. Kiểm tra TypeScript

- Không có `any` không cần thiết.
- Biến và hằng số có kiểu rõ ràng khi cần.
- Function có kiểu tham số và kiểu trả về phù hợp.
- Không tạo enum/type/interface trùng hoặc gần giống nhau.
- Không tạo type mới nếu có thể tái sử dụng type hiện có.
- Không dùng `as any` để che lỗi.
- Không dùng `@ts-ignore` để né lỗi.
- Nếu có lỗi TypeScript → sửa đúng nguyên nhân.

### 9.2. Kiểm tra tái sử dụng

- Có tái sử dụng công cụ hiện có không?
- Có tạo component/function/type/enum trùng không?
- Có tạo file/page không cần thiết không?
- Có thể dùng lại hook/utility/service không?
- Có thể dùng lại Dialog/Modal/Drawer không?

### 9.3. Kiểm tra UI

- Có dùng alert không?
- Có giữ đúng UI pattern không?
- Có tái sử dụng component chung không?
- Có tạo page mới không cần thiết không?
- Có đảm bảo accessibility không?
- Có xử lý loading và lỗi phù hợp không?

### 9.4. Kiểm tra phạm vi

- Có tự ý mở rộng phạm vi không?
- Có thay đổi file không liên quan không?
- Có thêm thư viện mới không?
- Có tạo route/page mới không?
- Có cần người dùng xác nhận thêm không?

### 9.5. Kiểm tra chất lượng

- Có lỗi lint/type/build không?
- Có lỗi logic không?
- Có thể đơn giản hóa code không?
- Có cần cập nhật skill từ góp ý của người dùng không?

### 9.6. Báo cáo

Sau khi code, báo cáo ngắn gọn:

- Đã sửa gì.
- Đã dùng lại công cụ nào.
- Có tạo file mới không.
- Có tạo page mới không.
- Có thay đổi cấu trúc dự án không.
- Có điểm nào cần người dùng xác nhận tiếp không.
- Nếu có quy tắc mới → đã cập nhật skill nào.
