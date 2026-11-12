import { useState } from "react";

import { useMutation } from "@tanstack/react-query";
import { ArrowLeft, Download, QrCode, RefreshCw } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

import { formatSchoolDate, schoolToday, teacherApi, useTeacherSession, useTeacherSessions } from "./teacher-data";
import { AttendanceStats, AttendanceTable, ErrorNotice, SessionHeading } from "./teacher-ui";

function SessionReport({ id }: { id: string }) {
  const detail = useTeacherSession(id);
  const session = detail.data?.session;
  const exportFile = useMutation({
    mutationFn: () => teacherApi.export(id),
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `diem-danh-${session?.classCode || "lop"}-${session?.date || id}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("Đã tải file Excel.");
    }
  });
  if (detail.isPending)
    return (
      <p role="status" className="rounded-2xl border bg-white p-8 text-center text-slate-600">
        Đang tải kết quả điểm danh…
      </p>
    );
  return (
    <div className="space-y-5">
      {detail.isError && <ErrorNotice error={detail.error} retry={() => void detail.refetch()} />}
      {session && (
        <>
          <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5">
            <SessionHeading session={session} />
            <div className="flex flex-wrap gap-2">
              <Button
                className="min-h-11"
                disabled={exportFile.isPending || detail.isError}
                onClick={() => exportFile.mutate()}
              >
                <Download aria-hidden="true" />
                {exportFile.isPending ? "Đang tải Excel…" : "Tải kết quả Excel"}
              </Button>
              <Button
                variant="outline"
                className="min-h-11"
                onClick={() => void detail.refetch()}
                disabled={detail.isFetching}
              >
                <RefreshCw aria-hidden="true" />
                {detail.isFetching ? "Đang cập nhật…" : "Cập nhật"}
              </Button>
              {(session.status === "OPEN" || session.date === schoolToday()) && (
                <Button asChild variant="outline" className="min-h-11">
                  <Link to={`/teacher/session/${id}`}>
                    <QrCode aria-hidden="true" />
                    {session.status === "OPEN" ? "Tiếp tục điểm danh" : "Mở lại điểm danh"}
                  </Link>
                </Button>
              )}
            </div>
            <p className="text-sm text-slate-600">
              {session.status === "OPEN"
                ? "Buổi học đang điểm danh. File Excel hiện tại là kết quả tạm thời; hãy kết thúc buổi để lưu danh sách vắng."
                : "Kết quả được lưu khi kết thúc buổi học. File Excel gồm cả sinh viên có mặt và vắng đã được ghi nhận."}
            </p>
            {exportFile.isError && <ErrorNotice error={exportFile.error} />}
          </section>
          <AttendanceStats records={detail.data!.records} closed={session.status === "CLOSED"} />
          <AttendanceTable records={detail.data!.records} closed={session.status === "CLOSED"} />
        </>
      )}
    </div>
  );
}

export default function TeacherReportsPage() {
  const [params, setParams] = useSearchParams();
  const [classCode, setClassCode] = useState("");
  const sessions = useTeacherSessions();
  const classes = [...new Set(sessions.data?.map((s) => s.classCode) ?? [])].sort();
  const options = sessions.data?.filter((s) => !classCode || s.classCode === classCode) ?? [];
  const selectedId = params.get("sessionId") || options[0]?.sessionId || "";
  const unknownSelection = selectedId && !options.some((s) => s.sessionId === selectedId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.14em] text-sky-700">Không gian giảng viên</p>
          <h1 className="mt-1 font-serif text-3xl font-semibold">Kết quả điểm danh</h1>
          <p className="mt-2 text-sm text-slate-600">Chọn lớp và buổi học để xem kết quả hoặc tải Excel.</p>
        </div>
        <Button asChild variant="outline" className="min-h-11">
          <Link to="/teacher">
            <ArrowLeft aria-hidden="true" />
            Lịch giảng dạy
          </Link>
        </Button>
      </div>
      {sessions.isError && <ErrorNotice error={sessions.error} retry={() => void sessions.refetch()} />}
      <section
        className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-[minmax(150px,1fr)_minmax(0,2fr)]"
        aria-label="Chọn buổi điểm danh"
      >
        <div className="space-y-2">
          <label htmlFor="report-class" className="block text-sm font-semibold">
            Lớp học phần
          </label>
          <select
            id="report-class"
            className="min-h-11 w-full rounded-lg border border-input bg-white px-3 text-sm"
            value={classCode}
            disabled={sessions.isPending || sessions.isError}
            onChange={(e) => {
              setClassCode(e.target.value);
              setParams({});
            }}
          >
            <option value="">Tất cả lớp được phân công</option>
            {classes.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0 space-y-2">
          <label htmlFor="report-session" className="block text-sm font-semibold">
            Buổi điểm danh
          </label>
          <select
            id="report-session"
            className="min-h-11 w-full min-w-0 rounded-lg border border-input bg-white px-3 text-sm"
            value={selectedId}
            disabled={sessions.isPending || sessions.isError || options.length === 0}
            onChange={(e) => setParams({ sessionId: e.target.value })}
          >
            {!selectedId && (
              <option value="">{sessions.isPending ? "Đang tải các buổi học…" : "Chưa có buổi điểm danh"}</option>
            )}
            {unknownSelection && <option value={selectedId}>Buổi điểm danh được chọn từ liên kết</option>}
            {options.map((s) => (
              <option key={s.sessionId} value={s.sessionId}>
                {formatSchoolDate(s.date)} · Tiết {s.startTiet}–{s.endTiet} · {s.classCode} ·{" "}
                {s.courseName || s.courseCode} · {s.status === "OPEN" ? "Đang điểm danh" : "Đã kết thúc"}
              </option>
            ))}
          </select>
        </div>
      </section>
      {selectedId ? (
        <SessionReport key={selectedId} id={selectedId} />
      ) : !sessions.isPending && !sessions.isError ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h2 className="font-semibold">Chưa có kết quả điểm danh</h2>
          <p className="mt-2 text-sm text-slate-600">
            Mở một buổi học từ lịch giảng dạy. Kết quả sẽ được lưu và hiển thị tại đây.
          </p>
          <Button asChild className="mt-5 min-h-11">
            <Link to="/teacher">Xem lịch giảng dạy</Link>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
