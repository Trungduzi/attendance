import { createHttpClient } from "@/core/http/client";
import { useCurrentUserStore } from "@/store/current-user.store";
import type { InternalAxiosRequestConfig } from "axios";
import { resolveApiBase } from "./endpoints";

const axiosInstance = createHttpClient({
  baseURL: resolveApiBase(import.meta.env.VITE_BASE_BE, window.location.origin),
  timeout: 60000,
  onUnauthorized: () => {}
});

axiosInstance.defaults.withCredentials = true;

let refreshPromise: Promise<void> | null = null;

function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = axiosInstance.post("/auth/refresh", {}, { silent: true })
      .then(() => undefined)
      .finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}

axiosInstance.interceptors.response.use(
  (res) => res,
  async (error) => {
    // The shared HTTP client wraps Axios errors; retain the request for cookie refresh.
    const original = (error.config ?? error.cause?.config) as
      (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const status = (error as { status?: number }).status ?? error.response?.status;
    const isAuthUrl = original?.url?.includes("/auth/") && original.url !== "/auth/change-password";
    if (status === 401 && original && !original._retry && !isAuthUrl) {
      original._retry = true;
      try {
        await refreshSession();
      } catch (e) {
        // A network outage or server failure is not an expired login session.
        const refreshStatus = (e as { status?: number }).status;
        if (refreshStatus === 401 || refreshStatus === 403) {
          useCurrentUserStore.getState().setCurrentUserState({ user: null });
          if (window.location.pathname !== "/login") window.location.replace("/login");
        }
        return Promise.reject(e);
      }
      return axiosInstance.request(original);
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
