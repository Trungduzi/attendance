import { createHttpClient } from "@/core/http/client";
import { useCurrentUserStore } from "@/store/current-user.store";

const axiosInstance = createHttpClient({
  baseURL: import.meta.env.VITE_BASE_BE || "http://localhost:8080/api",
  timeout: 60000,
  getToken: () => useCurrentUserStore.getState().user?.access_token,
  // Không clear ngay ở onUnauthorized để interceptor refresh kịp thử lại (xem bên dưới)
  onUnauthorized: () => {}
});

// Gửi HttpOnly refreshToken cookie kèm request
axiosInstance.defaults.withCredentials = true;

// Interceptor refresh: khi 401, thử lấy accessToken mới bằng refreshToken cookie
let isRefreshing = false;
let failedQueue: Array<{ resolve: (v: string) => void; reject: (e: unknown) => void }> = [];

function processQueue(error: unknown, token: string | null = null) {
  failedQueue.forEach((p) => {
    if (error) p.reject(error);
    else p.resolve(token!);
  });
  failedQueue = [];
}

axiosInstance.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config as { _retry?: boolean; headers?: Record<string, string> };
    const status = (error as { status?: number }).status ?? error.response?.status;
    // Không retry cho chính /auth/refresh và /auth/login
    const isAuthUrl = error.config?.url?.includes("/auth/");
    if (status === 401 && !original._retry && !isAuthUrl) {
      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          original.headers = { ...original.headers, Authorization: `Bearer ${token}` };
          return axiosInstance(original);
        });
      }
      original._retry = true;
      isRefreshing = true;
      try {
        // Gọi refresh không qua interceptor để tránh loop
        const { data } = await axiosInstance.post("/auth/refresh");
        const newToken = data.accessToken as string;
        const cur = useCurrentUserStore.getState().user;
        if (cur) {
          useCurrentUserStore.getState().setCurrentUserState({ user: { ...cur, access_token: newToken } });
        }
        processQueue(null, newToken);
        original.headers = { ...original.headers, Authorization: `Bearer ${newToken}` };
        return axiosInstance(original);
      } catch (e) {
        processQueue(e, null);
        useCurrentUserStore.getState().setCurrentUserState({ user: null });
        return Promise.reject(e);
      } finally {
        isRefreshing = false;
      }
    }
    // fallback cho AppError handler gốc
    return Promise.reject(error);
  }
);

export default axiosInstance;
