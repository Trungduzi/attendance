import api from "@/services/api/axios";
import { useQuery } from "@tanstack/react-query";

export const academicApi = api;
export const academicRoot = "/admin/academic";
export type Term = {
  id: string;
  academicYear: string;
  name: string;
  startDate: string;
  endDate: string;
  closed: boolean;
};
export type Lookup = { id: string; code: string; name: string };
export type ClassItem = {
  id: string;
  code: string;
  courseCode: string;
  courseName: string;
  teacherId: string | null;
  teacherName: string | null;
  termId: string | null;
  academicYear: string | null;
  termName: string | null;
  termClosed: boolean;
  capacity: number | null;
  warningPercent: number;
  archived: boolean;
  studentCount: number;
  retakeCount: number;
  scheduleCount: number;
  openCount: number;
  missingCount: number;
  closedCount?: number;
  warningCount?: number;
};
export type ClassList = {
  items: ClassItem[];
  total: number;
  page: number;
  size: number;
  stats: { classCount: number; enrollmentCount: number; openCount: number; missingCount: number; warningCount: number };
};
export type Lesson = {
  scheduleId: string;
  scheduleLocked: boolean;
  date: string;
  startTiet: number;
  endTiet: number;
  endTime: string | null;
  roomName: string | null;
  teacherName: string | null;
  sessionId: string | null;
  status: "OPEN" | "CLOSED" | null;
  rosterFrozen: boolean;
  presentCount: number;
  absentCount: number;
};
export type MatrixCell = { status: string; recordId: string; manualOverride: boolean; manualReason: string | null };
export type RosterStudent = {
  id: string;
  mssv: string;
  name: string;
  className: string | null;
  courseYear: string | null;
  enrollmentStatus: string;
  studyType: string;
  withdrawalReason: string | null;
  finalizedCount: number;
  absenceCount: number;
  presentCount: number;
  cells: Record<string, MatrixCell>;
};
export type ClassDetail = {
  courseClass: ClassItem;
  lessons: Lesson[];
  students: RosterStudent[];
  total: number;
  page: number;
  size: number;
};
export function useTerms() {
  return useQuery({
    queryKey: ["academic", "terms"],
    queryFn: async () => (await api.get<Term[]>(`${academicRoot}/terms`)).data
  });
}
export function useAcademicLookups() {
  return useQuery({
    queryKey: ["academic", "lookups"],
    queryFn: async () =>
      (await api.get<{ teachers: Lookup[]; courses: Lookup[]; cohorts: { name: string }[] }>(`${academicRoot}/lookups`))
        .data
  });
}
export function useAcademicClasses(params: Record<string, string | number>) {
  return useQuery({
    queryKey: ["academic", "classes", params],
    queryFn: async ({ signal }) =>
      (await api.get<ClassList>(`${academicRoot}/classes`, { params, signal, silent: true })).data,
    refetchInterval: 30000
  });
}
export function useAcademicClass(id: string, q: string, page: number) {
  return useQuery<ClassDetail>({
    queryKey: ["academic", "class", id, q, page],
    placeholderData: (previous) => previous?.courseClass.id === id ? previous : undefined,
    queryFn: async ({ signal }) =>
      (await api.get<ClassDetail>(`${academicRoot}/classes/${id}`, { params: { q, page }, signal, silent: true })).data,
    refetchInterval: 15000
  });
}
export const studyLabels: Record<string, string> = {
  REGULAR: "Học lần đầu",
  RETAKE: "Học lại",
  IMPROVEMENT: "Cải thiện"
};
export function termLabel(item: ClassItem) {
  return item.termId ? `${item.academicYear} · ${item.termName}` : "Chưa phân kỳ";
}
export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function matrixStatus(student: RosterStudent, lesson: Lesson) {
  const cell = student.cells[lesson.sessionId || ""];
  if (cell)
    return lesson.status === "OPEN" && cell.status === "ABSENT" && !cell.manualOverride ? "PENDING" : cell.status;
  return lesson.status === "OPEN" && !lesson.rosterFrozen && student.enrollmentStatus === "ACTIVE" ? "PENDING" : "NONE";
}
