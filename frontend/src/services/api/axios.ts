import { createHttpClient } from "@/core/http/client";

const axiosInstance = createHttpClient({
  baseURL: import.meta.env.VITE_BASE_BE || "http://localhost:8080/api",
  timeout: 60000,
  onUnauthorized: () => {}
});

axiosInstance.defaults.withCredentials = true;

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
        await axiosInstance.post("/auth/refresh");
        processQueue(null);
        return axiosInstance(original);
      } catch (e) {
        processQueue(e);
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
