package com.aface.attendance.exception;

import com.aface.attendance.dto.response.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class GlobalExceptionHandler {
    @ExceptionHandler(org.springframework.dao.DataIntegrityViolationException.class)
    public ResponseEntity<ApiResponse<Void>> handleIntegrity(org.springframework.dao.DataIntegrityViolationException ex) {
        return ResponseEntity.status(409).body(ApiResponse.error(409, "Dữ liệu trùng mã hoặc đã được sử dụng trong lịch sử điểm danh. Kiểm tra học kỳ, mã lớp; dùng khóa/lưu trữ thay cho xóa dữ liệu đã phát sinh."));
    }

    @ExceptionHandler(org.springframework.security.access.AccessDeniedException.class)
    public ResponseEntity<ApiResponse<Void>> handleAccess(org.springframework.security.access.AccessDeniedException ex) {
        return ResponseEntity.status(403).body(ApiResponse.error(403, "Bạn không có quyền thực hiện thao tác này"));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ApiResponse<Void>> handleIllegal(IllegalArgumentException ex) {
        String msg = translateToVietnamese(ex.getMessage());
        return ResponseEntity.badRequest().body(ApiResponse.error(400, msg));
    }

    private String translateToVietnamese(String msg) {
        if (msg == null) return "Dữ liệu không hợp lệ";
        if (msg.contains("File is empty") || msg.contains("File rỗng")) return "Vui lòng chọn file Excel";
        if (msg.contains("Only support") || msg.contains("Chỉ hỗ trợ")) return "Chỉ hỗ trợ file .xlsx hoặc .xls";
        if (msg.contains("does not exist")) return "Dữ liệu không tồn tại";
        if (msg.contains("already exists")) return "Dữ liệu đã tồn tại";
        if (msg.contains("No static resource")) return "Đường dẫn không tồn tại";
        if (msg.contains("Failed to read") || msg.contains("Không đọc được")) return "Không đọc được file Excel, vui lòng kiểm tra định dạng";
        return msg;
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiResponse<Void>> handleValidation(MethodArgumentNotValidException ex) {
        String msg = ex.getBindingResult().getFieldErrors().stream()
                .map(f -> f.getField() + ": " + f.getDefaultMessage())
                .findFirst().orElse("Dữ liệu không hợp lệ");
        return ResponseEntity.badRequest().body(ApiResponse.error(400, msg));
    }

    @ExceptionHandler(org.springframework.web.multipart.MaxUploadSizeExceededException.class)
    public ResponseEntity<ApiResponse<Void>> handleMaxSize(org.springframework.web.multipart.MaxUploadSizeExceededException ex) {
        return ResponseEntity.badRequest().body(ApiResponse.error(400, "File quá lớn, vui lòng chọn file nhỏ hơn 5MB"));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse<Void>> handleOther(Exception ex) {
        String msg = ex.getMessage() != null ? ex.getMessage() : "Lỗi hệ thống";
        if (msg.contains("FileUpload") || msg.contains("multipart")) return ResponseEntity.badRequest().body(ApiResponse.error(400, "Lỗi upload file, vui lòng thử lại"));
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(ApiResponse.error(500, "Lỗi hệ thống: " + msg));
    }

    @ExceptionHandler(org.springframework.web.server.ResponseStatusException.class)
    public ResponseEntity<ApiResponse<Void>> handleStatus(org.springframework.web.server.ResponseStatusException ex) {
        if (ex.getStatusCode().value() == 429) return ResponseEntity.status(429).body(ApiResponse.error(429, "Quá nhiều yêu cầu, thử lại sau"));
        return ResponseEntity.status(ex.getStatusCode()).body(ApiResponse.error(ex.getStatusCode().value(), ex.getReason()));
    }
}
