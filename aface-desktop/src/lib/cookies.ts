// Chỉ refreshToken được lưu HttpOnly cookie bởi BE, FE không đọc được
// accessToken lưu memory (zustand) 5 phút, không lưu cookie
export const REFRESH_COOKIE = "refreshToken";

export function clearAuthCookies() {
  // BE sẽ xóa HttpOnly cookie khi logout, FE chỉ xóa state memory
}
