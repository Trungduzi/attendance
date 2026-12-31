import axiosInstance from "@/services/api/axios";
import { useCurrentUserStore } from "@/store/current-user.store";

export interface LoginPayload {
  username: string;
  password: string;
}

export async function login(payload: LoginPayload) {
  const { data } = await axiosInstance.post("/auth/login", payload, { silent: true });
  useCurrentUserStore.getState().setCurrentUserState({
    user: {
      id: data.id,
      username: data.username,
      role: data.role,
      access_token: ""
    }
  });
  return data;
}

export async function refreshAccessToken() {
  const { data } = await axiosInstance.post("/auth/refresh");
  return data.accessToken as string;
}

export async function logout() {
  await axiosInstance.post("/auth/logout").catch(() => {});
  useCurrentUserStore.getState().setCurrentUserState({ user: null });
}
