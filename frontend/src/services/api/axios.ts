import { createHttpClient } from "@/core/http/client";
import type { InternalAxiosRequestConfig } from "axios";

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
    // The shared HTTP client wraps Axios errors; retain the request for cookie refresh.
    const original = (error.config ?? error.cause?.config) as
      (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const status = (error as { status?: number }).status ?? error.response?.status;
    const isAuthUrl = original?.url?.includes("/auth/");
    if (status === 401 && original && !original._retry && !isAuthUrl) {
      if (isRefreshing) {
        return new Promise<void>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(() => axiosInstance.request(original));
      }
      original._retry = true;
      isRefreshing = true;
      try {
        await axiosInstance.post("/auth/refresh");
        processQueue(null);
        return axiosInstance.request(original);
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
