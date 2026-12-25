import axiosInstance from "@/services/api/axios";
import { useCurrentUserStore } from "@/store/current-user.store";

export interface LoginPayload {
  username: string;
  password: string;
}

export async function login(payload: LoginPayload) {
  // BE sẽ set accessToken + refreshToken vào HttpOnly cookie, browser tự lưu
  const { data } = await axiosInstance.post("/auth/login", payload, { silent: true });
  // React không cần biết token, chỉ lưu thông tin user để hiển thị UI (không lưu access_token nữa)
  useCurrentUserStore.getState().setCurrentUserState({
    user: {
      id: data.id,
      username: data.username,
      role: data.role,
      access_token: "" // không lưu token, để browser tự gán cookie
    }
  });
  return data;
}

export async function refreshAccessToken() {
  // Gọi refresh - BE đọc refreshToken cookie và set lại accessToken cookie
  const { data } = await axiosInstance.post("/auth/refresh");
  return data.accessToken as string;
}

export async function changeAdminPassword(currentPassword: string, newPassword: string) {
  await axiosInstance.put("/admin/password", { currentPassword, newPassword }, { silent: true });
  useCurrentUserStore.getState().setCurrentUserState({ user: null });
}

export async function logout() {
  await axiosInstance.post("/auth/logout").catch(() => {});
  useCurrentUserStore.getState().setCurrentUserState({ user: null });
}
