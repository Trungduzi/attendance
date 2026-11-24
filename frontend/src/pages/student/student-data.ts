import { useQuery } from "@tanstack/react-query";
import axiosInstance from "@/services/api/axios";
import { useCurrentUserStore } from "@/store/current-user.store";

export interface StudentSchedule {
  id: string; date: string; startTiet: number; endTiet: number;
  startTime: string | null; endTime: string | null; courseCode: string | null;
  courseName: string | null; classCode: string; teacherName: string | null; roomName: string | null;
  roomLat: number | null; roomLng: number | null; roomRadiusM: number | null;
  sessionId: string | null; sessionStatus: "OPEN" | "CLOSED" | null; attendanceAllowed: boolean;
  attendanceStatus: "PRESENT" | "LATE" | "ABSENT" | "RETRY" | null; manualOverride: boolean;
}
export function useStudentSchedules() {
  const userId = useCurrentUserStore((state) => state.user?.id);
  return useQuery({
    queryKey: ["student", userId, "schedules"],
    queryFn: async ({ signal }) => (await axiosInstance.get<StudentSchedule[]>("/student/schedules", { signal, silent: true })).data,
    refetchInterval: 15000,
    retry: false
  });
}
export function todayInVietnam(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  return ["year", "month", "day"].map((type) => parts.find((part) => part.type === type)?.value).join("-");
}
export function calendarDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function displayDate(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" });
}
export function attendanceMessage(item: StudentSchedule) {
  if (item.attendanceStatus === "RETRY") return "Giảng viên yêu cầu điểm danh lại";
  if (item.attendanceStatus === "PRESENT" || item.attendanceStatus === "LATE") return "Đã điểm danh";
  if (item.attendanceStatus === "ABSENT" && item.manualOverride) return "Giảng viên đã đánh dấu vắng";
  if (item.attendanceAllowed) return "Đang mở điểm danh";
  if (item.sessionStatus === "CLOSED") return "Đã kết thúc điểm danh";
  return "Chưa mở điểm danh";
}

export function canAttend(item: StudentSchedule) {
  return item.attendanceAllowed && item.attendanceStatus !== "PRESENT" && item.attendanceStatus !== "LATE"
    && !(item.attendanceStatus === "ABSENT" && item.manualOverride);
}
