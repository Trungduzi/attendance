import { useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, History, MapPin, RefreshCw } from "lucide-react";

import { PageHeader } from "@/components/common/page-sections";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorNotice } from "../teacher/teacher-ui";
import { displayDate } from "./student-data";
import {
  historyStatusLabels, historyTime, useStudentHistory, useStudentHistoryDetail,
  type HistoryFilters, type HistoryStatus, type StudentHistoryItem
} from "./attendance-history-data";

const emptyFilters: HistoryFilters = { courseClassId: "", status: "", from: "", to: "", page: 0 };
const fieldClass = "min-h-11 w-full min-w-0 rounded-lg border bg-background px-3 text-sm font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const statusStyles: Record<HistoryStatus, string> = {
  PRESENT: "bg-emerald-50 text-emerald-800", LATE: "bg-amber-50 text-amber-800",
  ABSENT: "bg-rose-50 text-rose-800", RETRY: "bg-amber-50 text-amber-800",
  PENDING_REVIEW: "bg-sky-50 text-sky-800", REVIEW_REJECTED: "bg-rose-50 text-rose-800", REVIEW_APPROVED: "bg-sky-50 text-sky-800"
};

function adjustmentStatusLabel(status: string) {
  if (status === "UNRECORDED") return "Chưa ghi nhận";
  if (status === "PENDING") return "Chưa điểm danh";
  return historyStatusLabels[status as HistoryStatus] || status;
}

function StatusBadge({ status }: { status: HistoryStatus }) {
  return <span className={`inline-flex w-fit rounded-md px-2.5 py-1 text-xs font-semibold ${statusStyles[status] ?? "bg-muted text-muted-foreground"}`}>{historyStatusLabels[status] ?? status}</span>;
}

function ResultExplanation({ item }: { item: StudentHistoryItem }) {
  if (item.status === "REVIEW_APPROVED") return <p className="text-sm text-muted-foreground">Ảnh đã được duyệt nhưng chưa có kết quả điểm danh. Vui lòng liên hệ giảng viên kiểm tra.</p>;
  if (item.status === "PENDING_REVIEW") return <p className="text-sm text-sky-800">Ảnh đã gửi và đang chờ giảng viên kiểm tra. Chưa xác nhận có mặt.</p>;
  if (item.status === "RETRY") return <p className="text-sm text-amber-800">Bạn được yêu cầu điểm danh lại. Hãy gửi lại ảnh khi phiên điểm danh được mở.</p>;
  if (item.manualOverride) return <p className="text-sm text-muted-foreground">Kết quả do giảng viên cập nhật{item.manualUpdatedAt ? ` lúc ${historyTime(item.manualUpdatedAt)}` : ""}.</p>;
  if (item.status === "ABSENT") return <p className="text-sm text-muted-foreground">Chưa có kết quả điểm danh được chấp nhận khi phiên kết thúc.</p>;
  if (item.status === "REVIEW_REJECTED") return <p className="text-sm text-muted-foreground">Ảnh gửi lên chưa được chấp nhận. Xem phản hồi của giảng viên bên dưới.</p>;
  return null;
}

function HistoryDetail({ sessionId, onClose, restoreFocus }: { sessionId: string | null; onClose: () => void; restoreFocus: () => void }) {
  const detail = useStudentHistoryDetail(sessionId);
  const item = detail.data?.item;
  return <Dialog open={Boolean(sessionId)} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-w-2xl p-5 transition-none sm:p-6" onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}>
      <DialogHeader>
        <DialogTitle>Chi tiết điểm danh</DialogTitle>
        <DialogDescription>Kết quả hiện tại và các lần điều chỉnh của buổi học. Giờ Việt Nam.</DialogDescription>
      </DialogHeader>
      {detail.isPending && <p role="status" className="py-8 text-center text-sm text-muted-foreground">Đang tải chi tiết…</p>}
      {detail.isError && <ErrorNotice error={detail.error} retry={() => void detail.refetch()} />}
      {!detail.isError && item && <div className="min-w-0 space-y-5">
        <section className="space-y-3 rounded-xl border bg-muted/30 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0"><p className="text-xs font-medium text-primary">{item.classCode}</p><h2 className="mt-1 break-words text-lg font-semibold">{item.courseName || item.courseCode || "Buổi học"}</h2></div>
            <StatusBadge status={item.status} />
          </div>
          <p className="text-sm capitalize">{displayDate(item.date)}</p>
          <p className="text-sm text-muted-foreground">Tiết {item.startTiet}–{item.endTiet}{item.startTime && item.endTime && ` · ${item.startTime.slice(0, 5)}–${item.endTime.slice(0, 5)}`} · {item.roomName || "Chưa có phòng"}</p>
          <p className="text-sm text-muted-foreground">Giảng viên: {item.teacherName || "Chưa có thông tin"}</p>
        </section>
        <section className="space-y-3" aria-label="Kết quả điểm danh">
          <ResultExplanation item={item} />
          <dl className="grid gap-4 rounded-xl border p-4 text-sm sm:grid-cols-2">
            <div><dt className="text-muted-foreground">Thời điểm điểm danh được ghi nhận</dt><dd className="mt-1 font-medium">{historyTime(item.checkedInAt)}</dd></div>
            <div><dt className="text-muted-foreground">Phiên điểm danh</dt><dd className="mt-1 font-medium">{item.sessionStatus === "CLOSED" ? "Đã đóng" : "Đang mở"}</dd></div>
            {item.reviewCreatedAt && <div className="sm:col-span-2"><dt className="text-muted-foreground">Lần gửi ảnh cần duyệt gần nhất</dt><dd className="mt-1 font-medium">{historyTime(item.reviewCreatedAt)}</dd></div>}
          </dl>
          {item.manualReason && <div className="rounded-lg border-l-4 border-primary bg-muted/40 p-4 text-sm"><p className="font-semibold">Lý do cập nhật kết quả</p><p className="mt-1 whitespace-pre-wrap break-words text-muted-foreground">{item.manualReason}</p></div>}
          {item.reviewDecisionReason && item.reviewDecisionReason !== item.manualReason && <div className="rounded-lg border p-4 text-sm"><p className="font-semibold">Phản hồi về ảnh điểm danh</p><p className="mt-1 whitespace-pre-wrap break-words text-muted-foreground">{item.reviewDecisionReason}</p></div>}
        </section>
        <section className="border-t pt-5" aria-labelledby="student-adjustment-title">
          <h2 id="student-adjustment-title" className="font-semibold">Lịch sử điều chỉnh</h2>
          {detail.data?.adjustments.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Chưa có điều chỉnh kết quả cho buổi học này.</p> : <ol className="mt-4 space-y-5 border-l pl-5">
            {detail.data?.adjustments.map((event) => <li key={event.id} className="relative min-w-0 text-sm">
              <span aria-hidden="true" className="absolute -left-[25px] top-1.5 size-2 rounded-full bg-primary" />
              <p className="font-semibold">{adjustmentStatusLabel(event.previousStatus)} → {adjustmentStatusLabel(event.newStatus)}</p>
              <p className="mt-1 text-xs text-muted-foreground">{historyTime(event.createdAt)} · {event.actorName || "Hệ thống"}</p>
              <p className="mt-2 whitespace-pre-wrap break-words text-muted-foreground">{event.reason}</p>
            </li>)}
          </ol>}
        </section>
        <div className="flex justify-end border-t pt-4"><Button variant="outline" onClick={onClose}>Đóng chi tiết</Button></div>
      </div>}
    </DialogContent>
  </Dialog>;
}

export default function StudentAttendanceHistoryPage() {
  const [filters, setFilters] = useState<HistoryFilters>(emptyFilters);
  const [selected, setSelected] = useState<string | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const history = useStudentHistory(filters);
  const invalidRange = Boolean(filters.from && filters.to && filters.from > filters.to);
  const hasFilters = Boolean(filters.courseClassId || filters.status || filters.from || filters.to);
  const loading = history.isPending || history.isPlaceholderData;
  const update = (key: keyof Omit<HistoryFilters, "page">, value: string) => setFilters((previous) => ({ ...previous, [key]: value, page: 0 }));
  const data = history.data;

  return <div className="workspace-page">
    <PageHeader title="Lịch sử điểm danh" description="Xem kết quả từng buổi học, ảnh đang chờ duyệt và lý do giảng viên điều chỉnh. Thời gian hiển thị theo giờ Việt Nam."
      actions={<Button variant="outline" disabled={history.isFetching || invalidRange} onClick={() => void history.refetch()}><RefreshCw aria-hidden="true" className={history.isFetching ? "animate-spin motion-reduce:animate-none" : ""} />Làm mới</Button>} />
    <section aria-label="Bộ lọc lịch sử điểm danh" className="workspace-panel p-4 sm:p-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <label className="grid min-w-0 gap-2 text-sm font-medium">Lớp học phần<select className={fieldClass} value={filters.courseClassId} onChange={(e) => update("courseClassId", e.target.value)}><option value="">Tất cả lớp</option>{data?.classes.map((item) => <option key={item.id} value={item.id}>{item.code}{item.courseName ? ` · ${item.courseName}` : ""}</option>)}</select></label>
        <label className="grid min-w-0 gap-2 text-sm font-medium">Kết quả<select className={fieldClass} value={filters.status} onChange={(e) => update("status", e.target.value)}><option value="">Tất cả kết quả</option>{Object.entries(historyStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="grid min-w-0 gap-2 text-sm font-medium">Từ ngày học<input type="date" className={fieldClass} value={filters.from} onChange={(e) => update("from", e.target.value)} aria-invalid={invalidRange} aria-describedby={invalidRange ? "history-date-error" : undefined} /></label>
        <label className="grid min-w-0 gap-2 text-sm font-medium">Đến ngày học<input type="date" className={fieldClass} value={filters.to} onChange={(e) => update("to", e.target.value)} aria-invalid={invalidRange} aria-describedby={invalidRange ? "history-date-error" : undefined} /></label>
      </div>
      {invalidRange && <p id="history-date-error" role="alert" className="mt-3 text-sm text-destructive">Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.</p>}
      {hasFilters && <Button variant="ghost" className="mt-3" onClick={() => setFilters(emptyFilters)}>Xóa bộ lọc</Button>}
    </section>
    {!invalidRange && <section className="workspace-panel" aria-labelledby="student-history-results" aria-busy={history.isFetching}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-4 sm:px-5">
        <h2 id="student-history-results" className="font-semibold">Kết quả các buổi học</h2>
        <p role="status" className="text-sm text-muted-foreground">{history.isFetching ? "Đang cập nhật…" : history.isError ? "Chưa tải được dữ liệu" : `${data?.total ?? 0} buổi học${hasFilters ? " phù hợp" : ""}`}</p>
      </div>
      {history.isError ? <div className="p-4"><ErrorNotice error={history.error} retry={() => void history.refetch()} /></div> : loading ? <p role="status" className="p-10 text-center text-sm text-muted-foreground">Đang tải lịch sử điểm danh…</p> : !data?.items.length ? <div className="px-5 py-12 text-center">
        <History aria-hidden="true" className="mx-auto size-8 text-muted-foreground" />
        <h3 className="mt-4 font-semibold">{hasFilters ? "Không có kết quả phù hợp" : "Chưa có lịch sử điểm danh"}</h3>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{hasFilters ? "Thử chọn lớp, kết quả hoặc khoảng ngày khác." : "Kết quả sẽ xuất hiện khi bạn điểm danh, gửi ảnh cần duyệt hoặc phiên học kết thúc."}</p>
      </div> : <div className="divide-y">
        {data.items.map((item) => <article key={item.sessionId} className="grid min-w-0 gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(180px,0.55fr)_auto] lg:items-center">
          <div className="min-w-0 space-y-2">
            <p className="text-xs font-semibold text-primary">{item.classCode}</p>
            <h3 className="break-words text-base font-semibold">{item.courseName || item.courseCode || "Buổi học"}</h3>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs leading-5 text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><CalendarDays aria-hidden="true" className="size-3.5 shrink-0" /><span className="capitalize">{displayDate(item.date)}</span></span>
              <span className="inline-flex items-center gap-1.5"><Clock3 aria-hidden="true" className="size-3.5 shrink-0" />Tiết {item.startTiet}–{item.endTiet}{item.startTime && item.endTime && ` · ${item.startTime.slice(0, 5)}–${item.endTime.slice(0, 5)}`}</span>
              <span className="inline-flex items-center gap-1.5"><MapPin aria-hidden="true" className="size-3.5 shrink-0" />{item.roomName || "Chưa có phòng"}</span>
            </div>
          </div>
          <div className="space-y-2"><StatusBadge status={item.status} /><p className="text-xs leading-5 text-muted-foreground">{item.status === "PENDING_REVIEW" ? `Gửi ảnh: ${historyTime(item.reviewCreatedAt)}` : item.manualOverride ? "Giảng viên đã cập nhật kết quả" : item.checkedInAt ? `Điểm danh: ${historyTime(item.checkedInAt)}` : "Chưa có thời điểm điểm danh"}</p></div>
          <Button variant="outline" className="w-full lg:w-auto" aria-label={`Xem chi tiết ${item.classCode} ngày ${item.date}`} onClick={(e) => { opener.current = e.currentTarget; setSelected(item.sessionId); }}>Xem chi tiết</Button>
        </article>)}
      </div>}
      {!loading && !history.isError && data && data.totalPages > 0 && <nav aria-label="Phân trang lịch sử" className="flex flex-wrap items-center justify-between gap-3 border-t p-4 sm:px-5">
        <p className="text-xs text-muted-foreground">Trang {data.page + 1}/{data.totalPages} · {data.total} buổi học</p>
        <div className="flex gap-2"><Button variant="outline" disabled={filters.page <= 0 || history.isFetching} onClick={() => setFilters((old) => ({ ...old, page: old.page - 1 }))}><ChevronLeft aria-hidden="true" />Trước</Button><Button variant="outline" disabled={filters.page + 1 >= data.totalPages || history.isFetching} onClick={() => setFilters((old) => ({ ...old, page: old.page + 1 }))}>Sau<ChevronRight aria-hidden="true" /></Button></div>
      </nav>}
    </section>}
    <HistoryDetail key={selected ?? "closed"} sessionId={selected} onClose={() => setSelected(null)} restoreFocus={() => opener.current?.focus()} />
  </div>;
}
