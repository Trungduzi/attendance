import type { ApiResponse } from "@/types/api";
import axios from "axios";
import type { AxiosInstance } from "axios";
import { toast } from "sonner";

import { parseAppError } from "./errors";
import type { HttpClientConfig } from "./types";

function isApiResponse(data: unknown): data is ApiResponse<unknown> {
  return (
    typeof data === "object" &&
    data !== null &&
    "status" in data &&
    "message" in data &&
    "data" in data &&
    "timestamp" in data
  );
}

export function createHttpClient(config: HttpClientConfig): AxiosInstance {
  const client = axios.create({
    baseURL: config.baseURL,
    timeout: config.timeout ?? 30000,
    headers: {
      "Content-Type": "application/json",
      ...config.headers
    }
  });

  client.interceptors.request.use((requestConfig) => {
    return requestConfig;
  });

  client.interceptors.response.use(
    (response) => {
      if (isApiResponse(response.data)) {
        const apiRes = response.data as ApiResponse<unknown>;
        const url = response.config.url || "";
        const isHealth = url.includes("/health");
        const isRefresh = url.includes("/auth/refresh");

        const isRead = ["get", "head", "options"].includes(response.config.method?.toLowerCase() ?? "get");
        if (!response.config.silent && !isRead && !isHealth && !isRefresh && apiRes.message) {
          toast.success(apiRes.message);
        }
        (response as unknown as { apiMessage?: string }).apiMessage = apiRes.message;
        response.data = apiRes.data;
      }
      return response;
    },
    (error) => {
      const responseData = error.response?.data as ApiResponse<unknown> | undefined;
      const url = error.config?.url || "";
      const isRefresh = url.includes("/auth/refresh");
      if (isApiResponse(responseData) && responseData.message) {
        if (!isRefresh && !error.config?.silent) toast.error(responseData.message);
        error.response.data = responseData;
      } else if (error.response?.data?.message && !isRefresh && !error.config?.silent) {
        toast.error(error.response.data.message);
      }
      const appError = parseAppError(error);
      if (appError.status === 401 && config.onUnauthorized) {
        config.onUnauthorized();
      }
      return Promise.reject(appError);
    }
  );

  return client;
}
