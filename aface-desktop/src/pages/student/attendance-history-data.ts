import { keepPreviousData, useQuery } from "@tanstack/react-query";

import axiosInstance from "@/services/api/axios";
import { useCurrentUserStore } from "@/store/current-user.store";

export type HistoryStatus = "PRESENT" | "LATE" | "ABSENT" | "RETRY" | "PENDING_REVIEW" | "REVIEW_REJECTED" | "REVIEW_APPROVED";
export const historyStatusLabels: Record<HistoryStatus, string> = {
  PRESENT: "Có mặt", LATE: "Đi muộn", ABSENT: "Vắng", RETRY: "Điểm danh lại",
  PENDING_REVIEW: "Chờ giảng viên duyệt", REVIEW_REJECTED: "Ảnh không được duyệt", REVIEW_APPROVED: "Ảnh đã được duyệt"
};
export interface StudentHistoryItem {
  sessionId: string; scheduleId: string; courseClassId: string;
  classCode: string; courseCode: string | null; courseName: string | null;
  date: string; startTiet: number; endTiet: number;
  startTime: string | null; endTime: string | null;
  roomName: string | null; teacherName: string | null; sessionStatus: "OPEN" | "CLOSED";
  recordId: string | null; status: HistoryStatus; checkedInAt: string | null;
  recordedAt: string | null; manualOverride: boolean;
  manualReason: string | null; manualUpdatedAt: string | null;
  reviewStatus: "PENDING" | "APPROVED" | "REJECTED" | null;
  reviewReason: string | null; reviewDecisionReason: string | null; reviewCreatedAt: string | null;
}
export interface StudentHistoryPage {
  items: StudentHistoryItem[]; total: number; page: number; size: number; totalPages: number;
  classes: { id: string; code: string; courseName: string | null }[];
}
export interface HistoryFilters { courseClassId: string; status: string; from: string; to: string; page: number }
export interface StudentHistoryDetail {
  item: StudentHistoryItem;
  adjustments: { id: string; previousStatus: string; newStatus: string; reason: string; createdAt: string; actorName: string | null }[];
}
export function useStudentHistory(filters: HistoryFilters) {
  const userId = useCurrentUserStore((s) => s.user?.id);
  const valid = !filters.from || !filters.to || filters.from <= filters.to;
  return useQuery({
    queryKey: ["student", userId, "attendance-history", filters],
    queryFn: async ({ signal }) => (await axiosInstance.get<StudentHistoryPage>("/student/attendance-history", {
      signal, silent: true,
      params: { courseClassId: filters.courseClassId || undefined, status: filters.status || undefined,
        from: filters.from || undefined, to: filters.to || undefined, page: filters.page, size: 20 }
    })).data,
    enabled: Boolean(userId) && valid,
    placeholderData: keepPreviousData,
    refetchInterval: 30000,
    retry: false
  });
}
export function useStudentHistoryDetail(sessionId: string | null) {
  const userId = useCurrentUserStore((s) => s.user?.id);
  return useQuery({
    queryKey: ["student", userId, "attendance-history-detail", sessionId],
    queryFn: async ({ signal }) => (await axiosInstance.get<StudentHistoryDetail>(`/student/attendance-history/${sessionId}`, { signal, silent: true })).data,
    enabled: Boolean(userId && sessionId), retry: false, refetchOnMount: "always"
  });
}
export function historyTime(value: string | null) {
  return value ? new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  }).format(new Date(value)) : "Chưa ghi nhận";
}
