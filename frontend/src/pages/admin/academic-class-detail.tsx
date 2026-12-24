import { useDeferredValue, useState } from "react";

import { formatSchoolDate, teacherApi, useLessonClock } from "@/pages/teacher/teacher-data";
import { ErrorNotice } from "@/pages/teacher/teacher-ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CircleCheck, Download, RotateCcw, Settings2 } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { PageHeader } from "@/components/common/page-sections";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

import { LessonForm, Restore } from "../roster-tools";
import { AcademicClassForm } from "./academic-class-form";
import {
  type ClassItem,
  type Lesson,
  type RosterStudent,
  academicApi,
  academicRoot,
  matrixStatus,
  saveBlob,
  studyLabels,
  termLabel,
  useAcademicClass
} from "./academic-data";
import { AcademicReconcile } from "./academic-reconcile";
import { AcademicSession } from "./academic-session";
import { AcademicEmpty, AcademicStats, Field, Pager } from "./academic-ui";
import { AddStudent } from "./add-student";

const cellLabels: Record<string, string> = {
  PRESENT: "CM",
  LATE: "Muộn",
  ABSENT: "Vắng",
  RETRY: "Lại",
  PENDING: "Chờ",
  NONE: "—"
};
const cellStyles: Record<string, string> = {
  PRESENT: "bg-emerald-50 text-emerald-800",
  LATE: "bg-amber-50 text-amber-800",
  ABSENT: "bg-rose-50 text-rose-800",
  RETRY: "bg-amber-50 text-amber-800",
  PENDING: "bg-slate-100 text-slate-500",
  NONE: "text-slate-400"
};

function ClassSettings({ item, inline = false }: { item: ClassItem; inline?: boolean }) {
  const [editing, setEditing] = useState(false);
  return (
    <>
      {inline ? (
        <button className="font-semibold underline" onClick={() => setEditing(true)}>
          Thiết lập lớp
        </button>
      ) : (
        <Button variant="outline" onClick={() => setEditing(true)}>
          <Settings2 />
          Thiết lập lớp
        </Button>
      )}
      {editing && <AcademicClassForm item={item} onClose={() => setEditing(false)} />}
    </>
  );
}

function ClassCompletion({ item, refresh }: { item: ClassItem; refresh: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const client = useQueryClient();
  const action = item.archived ? "Mở lại lớp" : "Kết thúc lớp";
  const change = useMutation({
    mutationFn: () =>
      academicApi.patch(`${academicRoot}/classes/${item.id}/completion`, { completed: !item.archived }, { silent: true }),
    onSuccess: async () => {
      await Promise.all([refresh(), client.invalidateQueries({ queryKey: ["admin", "directory"] })]);
      setConfirming(false);
      toast.success(item.archived ? "Đã mở lại lớp" : "Đã kết thúc lớp");
    }
  });
  return (
    <Dialog
      open={confirming}
      onOpenChange={(open) => {
        if (change.isPending) return;
        change.reset();
        setConfirming(open);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">
          {item.archived ? <RotateCcw /> : <CircleCheck />}
          {action}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {action} {item.code}?
          </DialogTitle>
          <DialogDescription>
            {item.archived
              ? "Bạn có thể chỉnh sửa thiết lập lớp, thêm buổi học và tiếp tục điểm danh."
              : "Bạn vẫn xem được lịch sử điểm danh. Để sửa thiết lập hoặc thêm buổi học, bạn cần mở lại lớp."}
          </DialogDescription>
        </DialogHeader>
        {change.isError && <ErrorNotice error={change.error} />}
        <DialogFooter>
          <Button variant="outline" disabled={change.isPending} onClick={() => setConfirming(false)}>
            Hủy
          </Button>
          <Button disabled={change.isPending} onClick={() => change.mutate()}>
            {change.isPending ? "Đang lưu…" : action}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function AcademicClassDetailPage() {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") || "roster";
  const [q, setQ] = useState("");
  const search = useDeferredValue(q);
  const [page, setPage] = useState(0);
  const detail = useAcademicClass(id, search, page);
  const { today, hasEnded } = useLessonClock(detail.data?.lessons);
  const client = useQueryClient();
  const [withdrawing, setWithdrawing] = useState<RosterStudent | null>(null);
  const [password, setPassword] = useState("");
  const [reason, setReason] = useState("");
  const [reconciling, setReconciling] = useState<Lesson | null>(null);
  const refresh = async () => {
    await client.invalidateQueries({ queryKey: ["academic"] });
    await client.invalidateQueries({ queryKey: ["teacher"] });
  };
  const withdraw = useMutation({
    mutationFn: () =>
      academicApi.patch(
        `${academicRoot}/classes/${id}/enrollments/${withdrawing!.id}/withdraw`,
        { reason, password },
        { silent: true }
      ),
    onSuccess: async () => {
      await refresh();
      {
        setPassword("");
        setWithdrawing(null);
      }
      toast.success("Đã rút đăng ký; lịch sử điểm danh được giữ lại");
    }
  });
  const exportFile = useMutation({
    mutationFn: async () =>
      (await academicApi.get<Blob>(`${academicRoot}/classes/${id}/export`, { responseType: "blob" })).data,
    onSuccess: (blob) => saveBlob(blob, `diem-danh-lop-${detail.data?.courseClass.code}.xlsx`)
  });
  const open = useMutation({
    mutationFn: (scheduleId: string) => teacherApi.create(scheduleId),
    onSuccess: async (session) => {
      await refresh();
      setParams({ tab: "sessions", sessionId: session.sessionId });
    }
  });
  const audit = useQuery({
    queryKey: ["academic", "audit", id],
    queryFn: async () =>
      (
        await academicApi.get<
          { id: string; action: string; details: string; actor: string | null; createdAt: string }[]
        >(`${academicRoot}/classes/${id}/audit`, { silent: true })
      ).data,
    enabled: tab === "audit"
  });
  if (detail.isPending)
    return (
      <AcademicEmpty>
        <span role="status">Đang tải lớp học phần…</span>
      </AcademicEmpty>
    );
  if (detail.isError) return <ErrorNotice error={detail.error} retry={() => void detail.refetch()} />;
  const { courseClass: cc, students, lessons, total } = detail.data;
  const locked = cc.archived || cc.termClosed;
  const closed = lessons.filter((l) => l.status === "CLOSED").length;
  const selectedSession = params.get("sessionId");
  const selectedLesson = lessons.find((l) => l.sessionId === selectedSession);
  const selectSession = (sessionId: string) => setParams({ tab: "sessions", sessionId });
  return (
    <div className="workspace-page">
      <Link
        to="/admin/course-classes"
        className="inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-slate-500 hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Tất cả lớp học phần
      </Link>
      <PageHeader
        title={`${cc.courseName} (${cc.code})`}
        description={
          <>
            {termLabel(cc)}
            <br />
            {cc.teacherName || "Chưa phân công giảng viên"}
            {cc.archived && " · Lớp đã kết thúc"}
            {cc.termClosed && " · Học kỳ đã khóa"}
          </>
        }
        actions={
          <>
            <Button variant="outline" disabled={exportFile.isPending} onClick={() => exportFile.mutate()}>
              <Download />
              {exportFile.isPending ? "Đang xuất…" : "Xuất bảng điểm danh"}
            </Button>
            {!locked && <ClassSettings key={id} item={cc} />}
            {!cc.termClosed && <ClassCompletion key={`${id}-${cc.archived}`} item={cc} refresh={refresh} />}
          </>
        }
      />
      <div className="workspace-panel @container">
        <AcademicStats
          items={[
            {
              label: "Sĩ số đang học",
              value: cc.studentCount,
              accent: true,
              note: cc.capacity ? `Sức chứa: ${cc.capacity} sinh viên` : "Tính từ đăng ký đang hiệu lực"
            },
            { label: "Sinh viên học lại", value: cc.retakeCount, note: "Giữ nguyên MSSV và hồ sơ sinh viên" },
            { label: "Buổi đã chốt", value: `${closed} / ${cc.scheduleCount}`, note: `${cc.openCount} phiên đang mở` },
            { label: "Buổi chưa mở điểm danh", value: cc.missingCount, note: "Đã qua giờ học, cần kiểm tra" }
          ]}
        />
      </div>
      {!cc.termId && !locked && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Lớp này chưa được phân kỳ. Vào <ClassSettings key={id} item={cc} inline /> để gán đúng năm học và học kỳ.
        </div>
      )}
      {exportFile.isError && <ErrorNotice error={exportFile.error} />}{" "}
      {open.isError && <ErrorNotice error={open.error} />}
      <nav aria-label="Các phần quản lý lớp" className="flex flex-wrap border-b">
        {[
          ["roster", "Danh sách sinh viên"],
          ["sessions", "Thời khóa biểu & điểm danh"],
          ["matrix", "Bảng tổng hợp"],
          ["audit", "Lịch sử thay đổi"]
        ].map(([key, label]) => (
          <button
            key={key}
            aria-current={tab === key ? "page" : undefined}
            onClick={() => setParams({ tab: key })}
            className={`min-h-11 border-b-2 px-3 text-sm font-semibold transition-colors ${tab === key ? "border-primary text-primary" : "border-transparent text-slate-600 hover:bg-slate-50"}`}
          >
            {label}
          </button>
        ))}
      </nav>
      {(tab === "roster" || tab === "matrix") && (
        <section className="workspace-panel overflow-hidden">
          <div className="flex flex-col justify-between gap-4 border-b p-5 sm:flex-row sm:items-end">
            <div className="w-full sm:max-w-sm">
              <Field label="Tìm sinh viên trong lớp" id="roster-search">
                <Input
                  id="roster-search"
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPage(0);
                  }}
                  placeholder="MSSV, họ tên hoặc lớp hành chính"
                />
              </Field>
            </div>
            {tab === "roster" ? (
              <AddStudent course={{ id, code: cc.code }} disabled={locked || cc.openCount > 0} />
            ) : (
              <p className="max-w-lg text-xs leading-5 text-slate-500">
                CM: Có mặt · Muộn · Vắng · Chờ: Chưa điểm danh · Lại: Cần điểm danh lại · —: Không thuộc danh sách hoặc
                chưa mở buổi.
              </p>
            )}
          </div>
          {tab === "roster" && cc.openCount > 0 && (
            <p className="border-b bg-amber-50 px-5 py-3 text-xs text-amber-900">
              Kết thúc phiên đang mở trước khi thay đổi danh sách sinh viên.
            </p>
          )}
          {tab === "matrix" && (
            <p className="border-b px-5 py-3 text-xs leading-5 text-slate-500">
              Tỷ lệ vắng chỉ tính trên kết quả đã chốt của từng sinh viên. Cảnh báo từ {cc.warningPercent}%; bấm vào
              ngày học để xem và điều chỉnh.
            </p>
          )}
          {detail.isPlaceholderData ? (
            <AcademicEmpty>
              <span role="status">Đang tải danh sách sinh viên…</span>
            </AcademicEmpty>
          ) : !students.length ? (
            <AcademicEmpty>
              {q
                ? "Không có sinh viên phù hợp."
                : "Lớp chưa có sinh viên. Thêm MSSV hoặc đồng bộ đăng ký học từ Excel."}
            </AcademicEmpty>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="sticky left-0 z-10 min-w-52 bg-slate-50 px-5 py-3">Sinh viên</th>
                    {tab === "roster" ? (
                      <>
                        <th className="px-4 py-3">Lớp / khóa</th>
                        <th className="px-4 py-3">Đăng ký</th>
                        <th className="px-4 py-3">Vắng / đã chốt</th>
                        <th className="px-4 py-3">Quản lý</th>
                      </>
                    ) : (
                      <>
                        <th className="min-w-28 px-4 py-3">Vắng / đã chốt</th>
                        {lessons.map((l) => (
                          <th key={l.scheduleId} className="min-w-24 px-2 py-2 text-center">
                            {l.sessionId ? (
                              <button
                                className="min-h-11 rounded-lg px-2 text-primary hover:bg-brand-50"
                                onClick={() => selectSession(l.sessionId!)}
                              >
                                {formatSchoolDate(l.date).slice(0, 5)}
                                <span className="block text-[10px] text-slate-500">
                                  T{l.startTiet}–{l.endTiet}
                                  {l.status === "OPEN" ? " · Mở" : ""}
                                </span>
                              </button>
                            ) : (
                              <span>
                                {formatSchoolDate(l.date).slice(0, 5)}
                                <span className="mt-1 block text-[10px]">
                                  T{l.startTiet}–{l.endTiet}
                                </span>
                              </span>
                            )}
                          </th>
                        ))}
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {students.map((st) => {
                    const percent = st.finalizedCount ? (st.absenceCount / st.finalizedCount) * 100 : null;
                    const warn = percent !== null && st.absenceCount > 0 && percent >= cc.warningPercent;
                    return (
                      <tr key={st.id} className="border-t">
                        <td className="sticky left-0 z-10 bg-white px-5 py-4">
                          <Link to={`/admin/students/${st.id}`} className="font-semibold hover:text-primary">
                            {st.name}
                          </Link>
                          <p className="mt-1 text-xs text-slate-500">{st.mssv}</p>
                          {st.enrollmentStatus !== "ACTIVE" && (
                            <span className="mt-1 block text-[10px] text-amber-800">Đã rút / lịch sử</span>
                          )}
                        </td>
                        {tab === "roster" ? (
                          <>
                            <td className="px-4 py-4">
                              {st.className || "—"}
                              <p className="mt-1 text-xs text-slate-500">{st.courseYear || "Chưa rõ khóa"}</p>
                            </td>
                            <td className="px-4 py-4">
                              <span
                                className={`rounded-sm px-2.5 py-1 text-xs ${st.studyType === "RETAKE" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"}`}
                              >
                                {studyLabels[st.studyType]}
                              </span>
                            </td>
                            <td className="px-4 py-4">
                              <span className={warn ? "font-bold text-rose-700" : "font-medium"}>
                                {st.absenceCount} / {st.finalizedCount}
                              </span>
                              <p className={`mt-1 text-xs ${warn ? "text-rose-700" : "text-slate-500"}`}>
                                {percent === null
                                  ? "Chưa có kết quả"
                                  : `${percent.toFixed(1)}%${warn ? " · Cảnh báo" : ""}`}
                              </p>
                            </td>
                            <td className="px-4 py-4">
                              {st.enrollmentStatus === "ACTIVE" ? (
                                <Button
                                  variant="ghost"
                                  disabled={locked || cc.openCount > 0}
                                  onClick={() => {
                                    setWithdrawing(st);
                                    setReason("");
                                    withdraw.reset();
                                  }}
                                >
                                  Xóa khỏi lớp
                                </Button>
                              ) : st.enrollmentStatus === "WITHDRAWN" ? (
                                <Restore
                                  root={academicRoot + "/classes/" + id}
                                  student={st.id}
                                  refresh={refresh}
                                  disabled={locked || cc.openCount > 0}
                                />
                              ) : (
                                <span>Chỉ có lịch sử</span>
                              )}
                            </td>
                          </>
                        ) : (
                          <>
                            <td className={`px-4 py-4 tabular-nums ${warn ? "font-bold text-rose-700" : ""}`}>
                              {st.absenceCount}/{st.finalizedCount}
                              <p className="mt-1 text-xs">
                                {percent === null ? "—" : `${percent.toFixed(1)}%`}
                                {warn ? " · Cảnh báo" : ""}
                              </p>
                            </td>
                            {lessons.map((l) => {
                              const status = matrixStatus(st, l);
                              return (
                                <td key={l.scheduleId} className="px-2 py-3 text-center">
                                  <span
                                    title={st.cells[l.sessionId || ""]?.manualReason || cellLabels[status]}
                                    className={`inline-block min-w-10 rounded-sm px-2 py-1.5 text-[11px] font-semibold ${cellStyles[status]}`}
                                  >
                                    {cellLabels[status]}
                                  </span>
                                </td>
                              );
                            })}
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Pager page={page} size={50} total={total} busy={detail.isFetching} onPage={setPage} />
        </section>
      )}
      {tab === "sessions" && (
        <>
          <section className="workspace-panel overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
              <h2 className="font-semibold">
                Các buổi học <span className="ml-1 text-slate-400">({lessons.length})</span>
              </h2>
              {!locked && (
                <div className="flex flex-wrap items-center gap-2">
                  <LessonForm root={academicRoot + "/classes/" + id} refresh={refresh} />
                  <Button asChild>
                    <Link to={`/admin/import-timetable${cc.termId ? `?termId=${cc.termId}` : ""}`}>
                      Nhập thời khóa biểu
                    </Link>
                  </Button>
                </div>
              )}
            </div>
            {!lessons.length ? (
              <AcademicEmpty>
                Chưa có buổi học.{!locked && " Bạn có thể thêm buổi học hoặc nhập thời khóa biểu."}
              </AcademicEmpty>
            ) : (
              <div className="max-h-[420px] overflow-auto">
                <table className="w-full min-w-[800px] text-left text-sm">
                  <thead className="sticky top-0 bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="p-4">Ngày học</th>
                      <th className="p-4">Tiết · Phòng</th>
                      <th className="p-4">Giảng viên</th>
                      <th className="p-4">Trạng thái</th>
                      <th className="p-4">Có mặt / vắng</th>
                      <th className="p-4">Chi tiết</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lessons.map((l) => (
                      <tr
                        key={l.scheduleId}
                        className={`border-t ${selectedSession === l.sessionId && l.sessionId ? "bg-brand-50/60" : ""}`}
                      >
                        <td className="p-4 font-semibold">{formatSchoolDate(l.date)}</td>
                        <td className="p-4">
                          {l.startTiet}–{l.endTiet} · {l.roomName || "—"}
                        </td>
                        <td className="p-4">{l.teacherName || "—"}</td>
                        <td className="p-4">
                          <span
                            className={`text-xs ${l.status === "OPEN" ? "text-emerald-700" : !l.status && l.date < today ? "text-amber-800" : "text-slate-500"}`}
                          >
                            {l.status === "OPEN"
                              ? "Đang điểm danh"
                              : l.status === "CLOSED"
                                ? "Đã chốt"
                                : l.date < today
                                  ? "Đã qua · Chưa mở phiên"
                                  : "Chưa mở phiên"}
                          </span>
                        </td>
                        <td className="p-4 tabular-nums">
                          {l.sessionId ? `${l.presentCount} / ${l.status === "CLOSED" ? l.absentCount : "—"}` : "—"}
                        </td>
                        <td className="p-4">
                          {l.sessionId ? (
                            <Button variant="outline" onClick={() => selectSession(l.sessionId!)}>
                              Xem kết quả
                            </Button>
                          ) : l.date === today && hasEnded(l) ? (
                            <span className="text-xs text-slate-500">Đã hết giờ học</span>
                          ) : l.date === today && !l.endTime ? (
                            <span className="text-xs text-slate-500">Chưa có khung giờ</span>
                          ) : l.date === today && !locked ? (
                            <Button
                              variant="outline"
                              disabled={open.isPending}
                              onClick={() => open.mutate(l.scheduleId)}
                            >
                              Mở điểm danh
                            </Button>
                          ) : l.date < today ? (
                            <Button variant="outline" onClick={() => setReconciling(l)}>
                              Điểm danh bổ sung
                            </Button>
                          ) : (
                            <span className="text-xs text-slate-400">Theo lịch học</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          {selectedLesson?.sessionId && (
            <AcademicSession key={selectedLesson.sessionId} id={selectedLesson.sessionId} locked={locked} />
          )}
        </>
      )}
      {tab === "audit" && (
        <section className="workspace-panel">
          <div className="border-b p-5">
            <h2 className="font-semibold">Lịch sử thay đổi</h2>
            <p className="mt-1 text-xs text-slate-500">
              200 thay đổi gần nhất: đăng ký học, thiết lập lớp và điều chỉnh điểm danh.
            </p>
          </div>
          {audit.isError ? (
            <ErrorNotice error={audit.error} retry={() => void audit.refetch()} />
          ) : audit.isPending ? (
            <AcademicEmpty>Đang tải lịch sử…</AcademicEmpty>
          ) : !audit.data?.length ? (
            <AcademicEmpty>Chưa có thay đổi được ghi nhận.</AcademicEmpty>
          ) : (
            <div className="divide-y">
              {audit.data.map((a) => (
                <div key={a.id} className="px-5 py-4">
                  <p className="text-sm leading-6">{a.details}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {a.actor || "Hệ thống"} · {new Date(a.createdAt).toLocaleString("vi-VN")}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
      {reconciling && (
        <AcademicReconcile
          classId={id}
          lesson={reconciling}
          onClose={() => setReconciling(null)}
          onSaved={selectSession}
        />
      )}
      {withdrawing && (
        <Dialog
          open
          onOpenChange={(value) => {
            if (!value && !withdraw.isPending) {
              setPassword("");
              setWithdrawing(null);
            }
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Xóa sinh viên khỏi lớp</DialogTitle>
              <DialogDescription>
                {withdrawing.name} · {withdrawing.mssv}. Sinh viên sẽ không còn trong sĩ số hiện tại; các buổi điểm danh
                đã lưu vẫn giữ nguyên.
              </DialogDescription>
            </DialogHeader>
            <Field label="Lý do rút đăng ký" id="withdraw-reason">
              <textarea
                id="withdraw-reason"
                required
                rows={3}
                maxLength={1000}
                className="w-full rounded-xl border border-input p-3 text-sm"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
            <label className="text-sm font-medium">
              Mật khẩu xác nhận
              <Input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {withdraw.isError && <ErrorNotice error={withdraw.error} />}
            <DialogFooter>
              <Button
                variant="outline"
                disabled={withdraw.isPending}
                onClick={() => {
                  setPassword("");
                  setWithdrawing(null);
                }}
              >
                Hủy
              </Button>
              <Button disabled={withdraw.isPending || !password || !reason.trim()} onClick={() => withdraw.mutate()}>
                {withdraw.isPending ? "Đang lưu…" : "Xóa khỏi lớp"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
