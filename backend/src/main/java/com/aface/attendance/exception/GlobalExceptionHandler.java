package com.aface.attendance.exception;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, Object>> handleIllegal(IllegalArgumentException ex) {
        String msg = translateToVietnamese(ex.getMessage());
        return ResponseEntity.badRequest().body(Map.of("message", msg));
    }

    private String translateToVietnamese(String msg) {
        if (msg == null) return "Dữ liệu không hợp lệ";
        // POI / Spring messages tiếng Anh -> dịch
        if (msg.contains("File is empty") || msg.contains("File rỗng")) return "Vui lòng chọn file Excel";
        if (msg.contains("Only support") || msg.contains("Chỉ hỗ trợ")) return "Chỉ hỗ trợ file .xlsx hoặc .xls";
        if (msg.contains("does not exist")) return "Dữ liệu không tồn tại";
        if (msg.contains("already exists")) return "Dữ liệu đã tồn tại";
        if (msg.contains("No static resource")) return "Đường dẫn không tồn tại";
        if (msg.contains("Failed to read") || msg.contains("Không đọc được")) return "Không đọc được file Excel, vui lòng kiểm tra định dạng";
        return msg;
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        String msg = ex.getBindingResult().getFieldErrors().stream()
                .map(f -> f.getField() + ": " + f.getDefaultMessage())
                .findFirst().orElse("Validation error");
        return ResponseEntity.badRequest().body(Map.of("message", msg));
    }

    @ExceptionHandler(org.springframework.web.multipart.MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, Object>> handleMaxSize(org.springframework.web.multipart.MaxUploadSizeExceededException ex) {
        return ResponseEntity.badRequest().body(Map.of("message", "File quá lớn, vui lòng chọn file nhỏ hơn 5MB"));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleOther(Exception ex) {
        String msg = ex.getMessage() != null ? ex.getMessage() : "Lỗi hệ thống";
        if (msg.contains("FileUpload") || msg.contains("multipart")) return ResponseEntity.badRequest().body(Map.of("message", "Lỗi upload file, vui lòng thử lại"));
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("message", "Lỗi hệ thống: " + msg));
    }
}
