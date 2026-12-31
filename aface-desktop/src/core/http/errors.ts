import axios from "axios";

export interface AppErrorPayload {
  /** HTTP status code when the error originated from a failed response. */
  status?: number;
  /** Stable error code (e.g. Axios `ERR_BAD_REQUEST`, `ERR_CANCELED`). */
  code?: string;
  /** Raw payload (e.g. response body) attached to the error. */
  data?: unknown;
  /** Original error that caused this `AppError`. */
  cause?: unknown;
}

/**
 * Normalized application error thrown by the HTTP layer. UI and TanStack Query
 * consumers can rely on a stable shape regardless of the underlying transport
 * (Axios errors, network failures, aborts, or plain `Error` instances).
 */
export class AppError extends Error {
  readonly status?: number;
  readonly code?: string;
  readonly data?: unknown;

  constructor(message: string, payload: AppErrorPayload = {}) {
    super(message);
    this.name = "AppError";
    this.status = payload.status;
    this.code = payload.code;
    this.data = payload.data;
    if (payload.cause !== undefined) {
      this.cause = payload.cause;
    }
    Object.setPrototypeOf(this, AppError.prototype);
  }

  /** Whether the request failed before receiving a server response. */
  get isNetworkError(): boolean {
    return this.status === undefined && this.code !== "ERR_CANCELED";
  }

  /** Whether the request was canceled (e.g. via `AbortSignal`). */
  get isCanceled(): boolean {
    return this.code === "ERR_CANCELED";
  }
}

function extractResponseMessage(data: unknown): string | undefined {
  if (typeof data === "string" && data.length > 0) {
    return data;
  }
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (typeof record.message === "string" && record.message.length > 0) {
      return record.message;
    }
  }
  return undefined;
}

/**
 * Converts any unknown error (Axios error, network failure, cancellation,
 * plain `Error`, arbitrary value) into a normalized {@link AppError}.
 */
export function parseAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  if (axios.isCancel(error)) {
    return new AppError("Request canceled", { code: "ERR_CANCELED", cause: error });
  }

  if (axios.isAxiosError<unknown>(error)) {
    const data = error.response?.data;
    const message = extractResponseMessage(data) ?? error.message ?? "Request failed";
    return new AppError(message, {
      status: error.response?.status,
      code: error.code,
      data,
      cause: error
    });
  }

  if (error instanceof Error) {
    return new AppError(error.message || "Unknown error", { cause: error });
  }

  return new AppError("Unknown error", { data: error, cause: error });
}
