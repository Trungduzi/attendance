import { useQuery } from "@tanstack/react-query";
import axiosInstance from "@/services/api/axios";
import { useCurrentUserStore } from "@/store/current-user.store";
import type { TeacherSchedule } from "./teacher-data";

export type ClassState = "ACTIVE" | "COMPLETED" | "UPCOMING" | "NO_SCHEDULE";
export interface TeacherClass {
  termLabel: string;
  id: string; classCode: string; courseCode: string | null; courseName: string | null;
  studentCount: number; scheduleCount: number; firstDate: string | null; lastDate: string | null; state: ClassState;
}
export interface TeacherClassDetail {
  courseClass: TeacherClass;
  students: { id: string; mssv: string; name: string; className: string; absenceCount: number }[];
  schedules: TeacherSchedule[];
}
export interface TeacherStudentDetail {
  id: string; name: string; mssv: string; className: string | null; courseClassCode: string;
  courseName: string | null; hasReferenceImage: boolean; absenceCount: number; totalLessons: number;
  absences: { sessionId: string; date: string | null; startTiet: number | null; endTiet: number | null; sessionStatus: "OPEN" | "CLOSED"; manualOverride: boolean; reason: string | null; adjustedAt: string | null }[];
}
export const classLabels: Record<ClassState, string> = { ACTIVE: "Đang dạy", COMPLETED: "Đã dạy", UPCOMING: "Sắp dạy", NO_SCHEDULE: "Chưa có lịch" };
export function useTeacherClasses() {
  const userId = useCurrentUserStore((s) => s.user?.id);
  return useQuery({ queryKey: ["teacher", userId, "classes"], queryFn: async ({ signal }) => (await axiosInstance.get<TeacherClass[]>("/teacher/classes", { signal, silent: true })).data, retry: false });
}
export function useTeacherClass(id: string | undefined) {
  const userId = useCurrentUserStore((s) => s.user?.id);
  return useQuery({ queryKey: ["teacher", userId, "class", id], queryFn: async ({ signal }) => (await axiosInstance.get<TeacherClassDetail>(`/teacher/classes/${id}`, { signal, silent: true })).data, enabled: Boolean(id), refetchInterval: 15000, retry: false });
}
export function useTeacherStudent(classId: string | undefined, studentId: string | undefined) {
  const userId = useCurrentUserStore((s) => s.user?.id);
  return useQuery({ queryKey: ["teacher", userId, "class", classId, "student", studentId], queryFn: async ({ signal }) => (await axiosInstance.get<TeacherStudentDetail>(`/teacher/classes/${classId}/students/${studentId}`, { signal, silent: true })).data, enabled: Boolean(classId && studentId), retry: false });
}
