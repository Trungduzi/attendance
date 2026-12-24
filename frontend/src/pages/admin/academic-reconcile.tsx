import { useState } from "react";

import type { TeacherClassDetail } from "@/pages/teacher/class-data";
import { formatSchoolDate } from "@/pages/teacher/teacher-data";
import { ErrorNotice } from "@/pages/teacher/teacher-ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Search } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

import { type Lesson, academicApi, academicRoot } from "./academic-data";
import { Field } from "./academic-ui";

const options = [
  { status: "PRESENT", label: "Có mặt", color: "border-emerald-300 bg-emerald-50 text-emerald-800" },
  { status: "LATE", label: "Đi muộn", color: "border-amber-300 bg-amber-50 text-amber-900" },
  { status: "ABSENT", label: "Vắng", color: "border-rose-300 bg-rose-50 text-rose-800" }
] as const;
type Status = (typeof options)[number]["status"];

function searchKey(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim()
    .replace(/\s+/g, " ");
}

export function AcademicReconcile({
  classId,
  lesson,
  onClose,
  onSaved
}: {
  classId: string;
  lesson: Lesson;
  onClose: () => void;
  onSaved: (sessionId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [statuses, setStatuses] = useState<Record<string, Status>>({});
  const [reason, setReason] = useState("");
  const [verified, setVerified] = useState(false);
  const client = useQueryClient();
  // Keep the full active roster stable while the admin reviews this lesson.
  const roster = useQuery({
    queryKey: ["reconcile-roster", classId, lesson.scheduleId],
    queryFn: async ({ signal }) =>
      (await academicApi.get<TeacherClassDetail>(`/teacher/classes/${classId}`, { signal, silent: true })).data
        .students,
    staleTime: Infinity,
    gcTime: 0,
    retry: false
  });
  const students = roster.data ?? [];
  const counts = { PRESENT: 0, LATE: 0, ABSENT: 0 };
  const entries = students.map(({ id, mssv }) => {
    const status = statuses[id] ?? "PRESENT";
    counts[status]++;
    return { mssv, status };
  });
  const term = searchKey(query);
  const visible = term
    ? students.filter((s) => searchKey(s.name).includes(term) || searchKey(s.mssv).includes(term))
    : students;
  const save = useMutation({
    mutationFn: async () =>
      (
        await academicApi.post<{ sessionId: string }>(
          `${academicRoot}/classes/${classId}/schedules/${lesson.scheduleId}/reconcile`,
          { reason, entries },
          { silent: true }
        )
      ).data,
    onSuccess: async (data) => {
      await client.invalidateQueries({ queryKey: ["academic"] });
      await client.invalidateQueries({ queryKey: ["teacher"] });
      toast.success("Đã lưu biên bản điểm danh bổ sung");
      onSaved(data.sessionId);
      onClose();
    }
  });
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !save.isPending) onClose();
      }}
    >
      <DialogContent className="flex max-h-[94dvh] flex-col gap-3 p-4 sm:max-w-3xl sm:p-6">
        <DialogHeader>
          <DialogTitle>Lập biên bản điểm danh bổ sung</DialogTitle>
          <DialogDescription>
            Buổi {formatSchoolDate(lesson.date)} · Tiết {lesson.startTiet}–{lesson.endTiet}. Mặc định tất cả có mặt.
            Chọn lại trạng thái cho sinh viên đi muộn hoặc vắng.
          </DialogDescription>
        </DialogHeader>
        {roster.isPending ? (
          <p role="status">Đang tải danh sách sinh viên…</p>
        ) : roster.isError ? (
          <ErrorNotice error={roster.error} retry={() => void roster.refetch()} />
        ) : !students.length ? (
          <p role="status">Lớp chưa có sinh viên đang đăng ký để lập biên bản.</p>
        ) : (
          <form
            className="flex min-h-0 flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            <div className="relative">
              <Search aria-hidden className="absolute left-3 top-3 size-5 text-slate-500" />
              <Input
                type="search"
                aria-label="Tìm theo tên hoặc MSSV"
                placeholder="Tìm theo tên hoặc MSSV"
                className="pl-10"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.preventDefault();
                }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold" aria-live="polite">
              <span className="mr-auto">Cả lớp · {students.length} sinh viên</span>
              {options.map(({ status, label, color }) => (
                <span key={status} className={`rounded-lg border px-2 py-1 ${color}`}>
                  {label} {counts[status]}
                </span>
              ))}
            </div>
            <div className="h-[48dvh] min-h-36 overflow-y-auto overscroll-contain rounded-xl border">
              {!visible.length && (
                <p role="status" className="p-6 text-center text-sm">
                  Không tìm thấy sinh viên phù hợp.
                </p>
              )}
              <ul className="divide-y">
                {visible.map(({ id, name, mssv }) => (
                  <li key={id} className="grid items-center gap-2 p-3 sm:grid-cols-[1fr_auto]">
                    <div className="min-w-0 break-words text-sm font-semibold">
                      {name}
                      <span className="block text-xs font-normal text-slate-600">{mssv}</span>
                    </div>
                    <div role="radiogroup" aria-label={`${name} · ${mssv}`} className="grid grid-cols-3 gap-1 sm:gap-2">
                      {options.map(({ status, label, color }) => {
                        const selected = (statuses[id] ?? "PRESENT") === status;
                        return (
                          <label key={status} className="relative">
                            {/* Keep the focus target inside its row when the roster scrolls. */}
                            <input
                              type="radio"
                              className="peer absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-default"
                              name={`attendance-${id}`}
                              value={status}
                              checked={selected}
                              disabled={save.isPending}
                              onChange={() => {
                                setStatuses((prev) => ({ ...prev, [id]: status }));
                                setVerified(false);
                              }}
                            />
                            <span
                              className={`flex min-h-11 items-center justify-center gap-1 rounded-lg border text-xs font-medium peer-focus-visible:ring-2 peer-focus-visible:ring-ring sm:w-24 sm:text-sm ${selected ? color : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}
                            >
                              {selected && <Check aria-hidden className="size-4" />}
                              {label}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <Field label="Lý do và căn cứ xác minh" id="reconcile-reason">
              <textarea
                id="reconcile-reason"
                rows={2}
                disabled={save.isPending}
                required
                maxLength={1000}
                className="w-full rounded-xl border border-input p-3 text-sm"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ví dụ: Đối chiếu danh sách ký tên của buổi học…"
              />
            </Field>
            <label className="flex items-start gap-3 text-sm leading-6">
              <input
                type="checkbox"
                className="mt-1"
                checked={verified}
                disabled={save.isPending}
                onChange={(e) => setVerified(e.target.checked)}
              />
              Tôi đã kiểm tra và xác nhận kết quả của cả {entries.length} sinh viên.
            </label>
            {save.isError && <ErrorNotice error={save.error} />}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>
                Hủy
              </Button>
              <Button type="submit" disabled={save.isPending || !verified || !entries.length || !reason.trim()}>
                {save.isPending ? "Đang lưu…" : "Chốt biên bản bổ sung"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
