import axios from "axios";
import type { AxiosInstance } from "axios";
import { toast } from "sonner";

import { parseAppError } from "./errors";
import type { HttpClientConfig } from "./types";
import type { ApiResponse } from "@/types/api";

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
    // Không gắn Authorization header nữa - dùng cookie HttpOnly, browser tự gán
    // Giữ lại cho tương thích nếu config.getToken còn được truyền (sẽ bỏ dần)
    const token = config.getToken?.();
    if (token && requestConfig.headers && !requestConfig.headers.Authorization) {
      // Chỉ gắn nếu caller vẫn truyền token (dần bỏ)
      // requestConfig.headers.Authorization = `Bearer ${token}`;
    }
    // CSRF: nếu BE bật CSRF CookieCsrfTokenRepository, axios sẽ tự đọc XSRF-TOKEN cookie và gửi X-XSRF-TOKEN header
    // axios mặc định đã hỗ trợ xsrfCookieName/xsrfHeaderName
    return requestConfig;
  });

  client.interceptors.response.use(
    (response) => {
      if (isApiResponse(response.data)) {
        const apiRes = response.data as ApiResponse<unknown>;
        const url = response.config.url || "";
        const isHealth = url.includes("/health");
        const isRefresh = url.includes("/auth/refresh");
        // Skill: mỗi khi call api đều toast message, riêng refresh không hiện, import chỉ hiện message từ ApiResponse
        if (!isHealth && !isRefresh && apiRes.message) {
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
        if (!isRefresh) toast.error(responseData.message);
        error.response.data = responseData;
      } else if (error.response?.data?.message && !isRefresh) {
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
