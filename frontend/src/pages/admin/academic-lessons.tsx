import { useState } from "react";

import { formatSchoolDate, teacherApi, useLessonClock } from "@/pages/teacher/teacher-data";
import { ErrorNotice } from "@/pages/teacher/teacher-ui";
import { useMutation } from "@tanstack/react-query";
import { CalendarPlus, FileUp, LockKeyhole, Pencil, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";

import type { ClassItem, Lesson } from "./academic-data";
import { type LessonAction, LessonDialog } from "./academic-lesson-dialog";
import { AcademicReconcile } from "./academic-reconcile";
import { AcademicEmpty } from "./academic-ui";

type Props = {
  courseClass: ClassItem;
  lessons: Lesson[];
  selectedSession: string | null;
  selectSession: (id: string) => void;
  refresh: () => Promise<void>;
};

function editable(lesson: Lesson) {
  return !lesson.sessionId && !lesson.scheduleLocked;
}

export function AcademicLessons({ courseClass: cc, lessons, selectedSession, selectSession, refresh }: Props) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [action, setAction] = useState<LessonAction | null>(null);
  const [reconciling, setReconciling] = useState<Lesson | null>(null);
  const { today, hasEnded } = useLessonClock(lessons);
  const locked = cc.archived || cc.termClosed;
  const available = lessons.filter(editable);
  const chosen = available.filter((lesson) => selected.has(lesson.scheduleId));
  const all = chosen.length === available.length;
  const protectedCount = lessons.length - available.length;
  const open = useMutation({
    mutationFn: (scheduleId: string) => teacherApi.create(scheduleId),
    onSuccess: async (session) => {
      await refresh();
      selectSession(session.sessionId);
    }
  });

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  function attendance(lesson: Lesson) {
    if (lesson.sessionId)
      return (
        <Button variant="outline" onClick={() => selectSession(lesson.sessionId!)}>
          Xem kết quả
        </Button>
      );
    if (lesson.date === today) {
      if (hasEnded(lesson)) return "Đã hết giờ học";
      if (!lesson.endTime) return "Chưa có khung giờ";
      if (!locked)
        return (
          <Button variant="outline" disabled={open.isPending} onClick={() => open.mutate(lesson.scheduleId)}>
            Mở điểm danh
          </Button>
        );
    }
    if (lesson.date < today)
      return (
        <Button variant="outline" onClick={() => setReconciling(lesson)}>
          Điểm danh bổ sung
        </Button>
      );
    return null;
  }

  return (
    <section className="workspace-panel @container overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
        <div>
          <h2 className="font-semibold">
            Các buổi học <span className="text-muted-foreground">({lessons.length})</span>
          </h2>
          {!locked && protectedCount > 0 && (
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {protectedCount} buổi đã khóa để giữ lịch sử giảng dạy và điểm danh.
            </p>
          )}
        </div>
        {!locked && (
          <div className="flex w-full flex-col gap-2 @sm:w-auto @sm:flex-row">
            <Button asChild variant="outline">
              <Link to={`/admin/import-timetable${cc.termId ? `?termId=${cc.termId}` : ""}`}>
                <FileUp aria-hidden="true" /> Nhập thời khóa biểu
              </Link>
            </Button>
            <Button onClick={() => setAction({ kind: "add", lessons: [] })}>
              <CalendarPlus aria-hidden="true" /> Thêm buổi học
            </Button>
          </div>
        )}
      </header>
      {open.isError && <ErrorNotice error={open.error} />}
      {!locked && available.length > 0 && (
        <div
          className={`flex flex-wrap items-center justify-between gap-x-3 border-b px-4 py-1.5 text-[13px] ${chosen.length ? "bg-brand-50" : ""}`}
        >
          <label className="flex min-h-11 cursor-pointer items-center gap-3 font-medium">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              ref={(node) => {
                if (node) node.indeterminate = !all && chosen.length > 0;
              }}
              checked={all}
              onChange={() => setSelected(new Set(all ? [] : available.map((l) => l.scheduleId)))}
            />
            Chọn tất cả ({available.length})
          </label>
          {chosen.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <span role="status" className="mr-1 text-xs font-medium">
                Đã chọn {chosen.length} buổi
              </span>
              <Button variant="outline" size="sm" onClick={() => setAction({ kind: "edit", lessons: chosen })}>
                <Pencil aria-hidden="true" /> Sửa
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-primary"
                onClick={() => setAction({ kind: "delete", lessons: chosen })}
              >
                <Trash2 aria-hidden="true" /> Xóa
              </Button>
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">Chọn nhiều buổi để sửa hoặc xóa cùng lúc.</span>
          )}
        </div>
      )}
      {!lessons.length ? (
        <AcademicEmpty>
          Chưa có buổi học.{!locked && " Bạn có thể thêm buổi học hoặc nhập thời khóa biểu."}
        </AcademicEmpty>
      ) : (
        <div className="max-h-[32rem] overflow-auto">
          <table className="block w-full text-left text-[13px] @4xl:table">
            <thead className="sticky top-0 z-10 hidden bg-slate-50 text-xs text-slate-600 @4xl:table-header-group">
              <tr>
                <th className="px-4 py-3">Ngày học</th>
                <th className="px-3">Tiết · Phòng</th>
                <th className="px-3">Giảng viên</th>
                <th className="px-3">Điểm danh</th>
                <th className="px-3">Chi tiết</th>
                {!locked && <th className="px-3 text-center">Lịch học</th>}
              </tr>
            </thead>
            <tbody className="block divide-y @4xl:table-row-group">
              {lessons.map((l) => {
                const date = formatSchoolDate(l.date);
                const label = `${date}, tiết ${l.startTiet}–${l.endTiet}`;
                const checked = editable(l) && selected.has(l.scheduleId);
                const highlighted = checked || (selectedSession && selectedSession === l.sessionId);
                return (
                  <tr
                    key={l.scheduleId}
                    className={`grid grid-cols-2 items-center gap-2 p-4 @4xl:table-row ${highlighted ? "bg-brand-50/60" : "hover:bg-slate-50/70"}`}
                  >
                    <td className="font-semibold tabular-nums @4xl:py-2 @4xl:pl-4">
                      {!locked && editable(l) ? (
                        <label className="flex min-h-11 cursor-pointer items-center gap-3">
                          <input
                            className="size-4 shrink-0 accent-primary"
                            type="checkbox"
                            checked={checked}
                            aria-label={`Chọn buổi ${label}`}
                            onChange={() => toggle(l.scheduleId)}
                          />
                          {date}
                        </label>
                      ) : (
                        <span className="flex min-h-11 items-center gap-3">
                          {!locked && (
                            <LockKeyhole aria-label="Đã khóa" className="size-4 shrink-0 text-muted-foreground" />
                          )}
                          {date}
                        </span>
                      )}
                    </td>
                    <td className="wrap-anywhere text-right @4xl:px-3 @4xl:text-left">
                      Tiết {l.startTiet}–{l.endTiet}
                      <p className="mt-0.5 text-xs text-muted-foreground">{l.roomName || "Chưa có phòng"}</p>
                    </td>
                    <td className="wrap-anywhere text-slate-600 @4xl:px-3">{l.teacherName || "—"}</td>
                    <td className="text-right text-xs @4xl:px-3 @4xl:text-left">
                      <span
                        className={
                          l.status === "OPEN"
                            ? "text-emerald-700"
                            : !l.status && l.date < today
                              ? "text-amber-800"
                              : "text-slate-600"
                        }
                      >
                        {l.status === "OPEN"
                          ? "Đang điểm danh"
                          : l.status === "CLOSED"
                            ? "Đã chốt"
                            : l.date < today
                              ? "Đã qua · Chưa mở phiên"
                              : "Chưa mở phiên"}
                      </span>
                      {l.sessionId && (
                        <p className="mt-1 tabular-nums text-muted-foreground">
                          {l.presentCount} có mặt{l.status === "CLOSED" && ` · ${l.absentCount} vắng`}
                        </p>
                      )}
                    </td>
                    <td className="text-xs text-muted-foreground @max-4xl:[&_button]:whitespace-normal @max-4xl:[&_button]:px-2 @4xl:px-3">
                      {attendance(l)}
                    </td>
                    {!locked && (
                      <td className="@4xl:w-24 @4xl:pr-2">
                        {editable(l) && (
                          <div className="flex justify-end">
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Sửa buổi học"
                              aria-label={`Sửa buổi ${label}`}
                              onClick={() => setAction({ kind: "edit", lessons: [l] })}
                            >
                              <Pencil aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-primary"
                              title="Xóa buổi học"
                              aria-label={`Xóa buổi ${label}`}
                              onClick={() => setAction({ kind: "delete", lessons: [l] })}
                            >
                              <Trash2 aria-hidden="true" />
                            </Button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {action && !locked && (
        <LessonDialog
          courseClass={cc}
          action={action}
          onClose={() => setAction(null)}
          onSaved={async () => {
            setAction(null);
            setSelected(new Set());
            await refresh();
          }}
        />
      )}
      {reconciling && (
        <AcademicReconcile
          classId={cc.id}
          lesson={reconciling}
          onClose={() => setReconciling(null)}
          onSaved={selectSession}
        />
      )}
    </section>
  );
}
