import axios from "axios";
import type { AxiosInstance } from "axios";

import { parseAppError } from "./errors";
import type { HttpClientConfig } from "./types";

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
    const token = config.getToken?.();
    if (token && requestConfig.headers) {
      requestConfig.headers.Authorization = `Bearer ${token}`;
    }
    return requestConfig;
  });

  client.interceptors.response.use(
    (response) => response,
    (error) => {
      const appError = parseAppError(error);
      if (appError.status === 401 && config.onUnauthorized) {
        config.onUnauthorized();
      }
      return Promise.reject(appError);
    }
  );

  return client;
}
