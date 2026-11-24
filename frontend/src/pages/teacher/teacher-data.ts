import { AppError } from "@/core/http/errors";
import axiosInstance from "@/services/api/axios";
import { useCurrentUserStore } from "@/store/current-user.store";
import { useQuery } from "@tanstack/react-query";

export interface TeacherSchedule {
  id: string;
  date: string;
  startTiet: number;
  endTiet: number;
  startTime: string | null;
  endTime: string | null;
  courseCode: string | null;
  courseName: string | null;
  classCode: string;
  roomName: string | null;
  sessionId: string | null;
  sessionStatus: "OPEN" | "CLOSED" | null;
  attendanceAllowed?: boolean;
  canManualOpen?: boolean;
}

export interface TeacherSession extends Omit<TeacherSchedule, "id" | "sessionId" | "sessionStatus"> {
  courseClassId: string;
  termLabel: string;
  id: string;
  sessionId: string;
  scheduleId: string;
  status: "OPEN" | "CLOSED";
  startedAt: string;
  closedAt: string | null;
  totalCount: number;
  presentCount: number;
  remainingCount: number;
  attendanceAllowed: boolean;
  autoCloseAt: string | null;
  canReopen: boolean;
  reopenCount: number;
  qrToken?: string | null;
  expiresAt?: string | null;
  expiresIn?: number;
}

export type AttendanceStatus = "PRESENT" | "LATE" | "ABSENT" | "PENDING" | "RETRY";

export interface AttendanceRow {
  recordId: string | null;
  sessionId: string;
  hasAttendanceImage: boolean;
  manualOverride: boolean;
  manualReason: string | null;
  manualUpdatedAt: string | null;
  studentId: string;
  mssv: string;
  name: string;
  className: string | null;
  status: AttendanceStatus;
  distanceM: number | null;
  faceConfidence: number | null;
  livenessPassed: boolean | null;
  createdAt: string | null;
}

export interface SessionDetail {
  session: TeacherSession;
  records: AttendanceRow[];
}

export const teacherApi = {
  reopen: async (id: string) =>
    (await axiosInstance.post<TeacherSession>(`/teacher/sessions/${id}/reopen`, {}, { silent: true })).data,
  create: async (scheduleId: string) =>
    (await axiosInstance.post<TeacherSession>("/teacher/sessions", { scheduleId }, { silent: true })).data,
  refresh: async (id: string) =>
    (await axiosInstance.post<TeacherSession>(`/teacher/sessions/${id}/refresh-qr`, {}, { silent: true })).data,
  close: async (id: string) =>
    (await axiosInstance.post<TeacherSession>(`/teacher/sessions/${id}/close`, {}, { silent: true })).data,
  export: async (id: string) => {
    try {
      return (
        await axiosInstance.get<Blob>("/teacher/reports/export", {
          params: { sessionId: id, format: "excel" },
          responseType: "blob",
          silent: true
        })
      ).data;
    } catch (error) {
      if (error instanceof AppError && error.data instanceof Blob) {
        const payload = await error.data.text();
        let message = "Không thể tải Excel. Vui lòng thử lại.";
        try {
          message = JSON.parse(payload).message || message;
        } catch {
          /* Non-JSON error response. */
        }
        throw new Error(message, { cause: error });
      }
      throw error;
    }
  }
};

export function useTeacherSchedules() {
  const userId = useCurrentUserStore((s) => s.user?.id);
  return useQuery({
    queryKey: ["teacher", userId, "schedules"],
    queryFn: async ({ signal }) =>
      (await axiosInstance.get<TeacherSchedule[]>("/teacher/schedules", { signal, silent: true })).data,
    refetchInterval: 15000,
    retry: false
  });
}

export function useTeacherSessions() {
  const userId = useCurrentUserStore((s) => s.user?.id);
  return useQuery({
    queryKey: ["teacher", userId, "sessions"],
    queryFn: async ({ signal }) =>
      (await axiosInstance.get<TeacherSession[]>("/teacher/sessions", { signal, silent: true })).data,
    retry: false
  });
}

export function useTeacherSession(id: string | undefined) {
  const userId = useCurrentUserStore((s) => s.user?.id);
  return useQuery({
    queryKey: ["teacher", userId, "session", id],
    queryFn: async ({ signal }) =>
      (await axiosInstance.get<SessionDetail>(`/teacher/sessions/${id}`, { signal, silent: true })).data,
    enabled: Boolean(id),
    refetchInterval: (query) => (query.state.data?.session.status === "OPEN" ? 10000 : false),
    retry: false
  });
}

export function schoolToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(now);
  return ["year", "month", "day"].map((type) => parts.find((part) => part.type === type)?.value).join("-");
}

export function calendarDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function formatSchoolDate(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });
}

export function formatSchoolTime(value: string | null) {
  return value
    ? new Date(value).toLocaleTimeString("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      })
    : "—";
}

export function secondsRemaining(expiresAt: string | null | undefined, now: number) {
  const expiry = expiresAt ? Date.parse(expiresAt) : NaN;
  return Number.isFinite(expiry) ? Math.max(0, Math.ceil((expiry - now) / 1000)) : 0;
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Không thể thực hiện. Vui lòng thử lại.";
}
