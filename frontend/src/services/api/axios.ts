import { createHttpClient } from "@/core/http/client";

// Dùng cookie HttpOnly cho cả accessToken (5p) và refreshToken (7d)
// Browser tự gán Cookie header, React không cần biết token, không cần Authorization header
const axiosInstance = createHttpClient({
  baseURL: import.meta.env.VITE_BASE_BE || "http://localhost:8080/api",
  timeout: 60000,
  // Không dùng getToken nữa - để browser tự gửi cookie
  onUnauthorized: () => {}
});

// Quan trọng: withCredentials để gửi cookie HttpOnly + SameSite Lax + Secure
// BE đã cấu hình CORS allowCredentials true + SameSite Lax + Secure false cho dev (true cho prod https)
axiosInstance.defaults.withCredentials = true;

// Interceptor refresh: dùng cookie, không cần gắn Authorization header
let isRefreshing = false;
let failedQueue: Array<{ resolve: () => void; reject: (e: unknown) => void }> = [];

function processQueue(error: unknown) {
  failedQueue.forEach((p) => {
    if (error) p.reject(error);
    else p.resolve();
  });
  failedQueue = [];
}

axiosInstance.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config as { _retry?: boolean };
    const status = (error as { status?: number }).status ?? error.response?.status;
    const isAuthUrl = error.config?.url?.includes("/auth/");
    if (status === 401 && !original._retry && !isAuthUrl) {
      if (isRefreshing) {
        return new Promise<void>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(() => axiosInstance(original));
      }
      original._retry = true;
      isRefreshing = true;
      try {
        // Gọi refresh - browser tự gửi refreshToken cookie, BE sẽ set lại accessToken cookie
        await axiosInstance.post("/auth/refresh");
        processQueue(null);
        // Retry lại request gốc - browser sẽ tự gửi accessToken cookie mới
        return axiosInstance(original);
      } catch (e) {
        processQueue(e);
        // Hết phiên, chuyển về login
        window.location.href = "/login";
        return Promise.reject(e);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
