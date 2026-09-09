import axiosInstance from "@/services/axios";
import { useCurrentUserStore } from "@/store/current-user.store";

export interface LoginPayload {
  username: string;
  password: string;
}

export async function login(payload: LoginPayload) {
  // BE set refreshToken HttpOnly cookie, trả accessToken trong body -> FE lưu memory
  const { data } = await axiosInstance.post("/auth/login", payload);
  useCurrentUserStore.getState().setCurrentUserState({
    user: {
      id: data.id,
      username: data.username,
      role: data.role,
      access_token: data.accessToken
    }
  });
  return data;
}

export async function refreshAccessToken() {
  // Gọi BE dùng refreshToken cookie (withCredentials) để lấy accessToken mới
  const { data } = await axiosInstance.post("/auth/refresh");
  const current = useCurrentUserStore.getState().user;
  if (current) {
    useCurrentUserStore.getState().setCurrentUserState({
      user: { ...current, access_token: data.accessToken }
    });
  }
  return data.accessToken as string;
}

export async function logout() {
  await axiosInstance.post("/auth/logout").catch(() => {});
  useCurrentUserStore.getState().setCurrentUserState({ user: null });
}
