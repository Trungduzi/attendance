import type { AxiosRequestConfig, AxiosResponse } from "axios";

export interface AuthAdapter {
  getAccessToken: () => string | null | undefined;
}

export interface HttpClientConfig {
  baseURL: string;
  timeout?: number;
  headers?: Record<string, string>;
  getToken?: AuthAdapter["getAccessToken"];
  onUnauthorized?: () => void;
}

export type HttpRequestConfig = AxiosRequestConfig;
export type HttpResponse<T = unknown> = AxiosResponse<T>;
