import { useRef, useState } from "react";

import axiosInstance from "@/services/api/axios";
import { useCurrentUserStore } from "@/store/current-user.store";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, History, Info, MapPin, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/common/page-sections";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";

import { ErrorNotice } from "./teacher-ui";

interface SessionHistory {
  id: string;
  sessionId: string;
  scheduleId: string;
  courseClassId: string;
  classCode: string;
  courseCode: string | null;
  courseName: string | null;
  date: string;
  startTiet: number;
  endTiet: number;
  startTime: string | null;
  endTime: string | null;
  roomName: string | null;
  status: "OPEN" | "CLOSED";
  startedAt: string;
  closedAt: string | null;
  autoCloseAt: string | null;
  reopenCount: number;
  legacyHistory: boolean;
}

interface HistoryPage {
  items: SessionHistory[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
  classes: { id: string; code: string; courseName: string | null }[];
}

type EventType =
  "OPEN" | "AUTO_OPEN" | "REOPEN" | "CLOSE" | "AUTO_CLOSE" | "LEGACY_OPEN" | "LEGACY_CLOSE" | "RECONCILED";
interface SessionEvent {
  id: string;
  type: EventType;
  occurredAt: string;
  actorName: string | null;
  autoCloseAt: string | null;
  reopenNumber: number | null;
}

const eventLabels: Record<EventType, string> = {
  OPEN: "Mở điểm danh",
  AUTO_OPEN: "Hệ thống tự mở",
  REOPEN: "Mở lại điểm danh",
  CLOSE: "Đóng điểm danh",
  AUTO_CLOSE: "Hệ thống tự đóng",
  LEGACY_OPEN: "Bắt đầu phiên đã lưu",
  LEGACY_CLOSE: "Đóng phiên đã lưu",
  RECONCILED: "Lập biên bản bổ sung"
};

const emptyFilters = { courseClassId: "", status: "", from: "", to: "" };
const controlClass =
  "min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh"
  }).format(new Date(`${value}T12:00:00+07:00`));
}

function formatTime(value: string | null) {
  if (!value) return "Chưa ghi nhận";
  return new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh"
  }).format(new Date(value));
}

function EventTimeline({ sessionId }: { sessionId: string }) {
  const userId = useCurrentUserStore((state) => state.user?.id);
  const query = useQuery({
    queryKey: ["teacher", userId, "attendance-history-events", sessionId],
    queryFn: async ({ signal }) =>
      (
        await axiosInstance.get<{ legacyHistory: boolean; events: SessionEvent[] }>(
          `/teacher/attendance-history/${sessionId}/events`,
          { signal, silent: true }
        )
      ).data,
    enabled: Boolean(userId),
    retry: false,
    refetchInterval: 30000
  });

  if (query.isPending)
    return (
      <p role="status" className="py-8 text-center text-sm text-muted-foreground">
        Đang tải nhật ký phiên…
      </p>
    );
  if (query.isError) return <ErrorNotice error={query.error} retry={() => void query.refetch()} />;
  const events = [...query.data.events].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));

  return (
    <div className="min-w-0 space-y-5">
      {query.data.legacyHistory && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900">
          <Info aria-hidden="true" className="mt-1 size-4 shrink-0" />
          <p>
            Phiên cũ chỉ có thời điểm bắt đầu và lần đóng cuối được lưu. Nhật ký đầy đủ của các lần mở lại trước đây
            chưa có; các thao tác mới sẽ được ghi nhận tại đây.
          </p>
        </div>
      )}
      {events.length === 0 ? (
        <p className="py-5 text-center text-sm text-muted-foreground">Chưa có sự kiện được ghi nhận cho phiên này.</p>
      ) : (
        <ol className="space-y-0" aria-label="Các lần mở và đóng điểm danh">
          {events.map((event, index) => {
            const automatic = event.type === "AUTO_OPEN" || event.type === "AUTO_CLOSE";
            const legacy = event.type.startsWith("LEGACY_");
            const actor =
              event.actorName ||
              (automatic
                ? "Hệ thống"
                : legacy
                  ? "Không có thông tin người thực hiện"
                  : "Hệ thống / tài khoản không còn thông tin");
            return (
              <li key={event.id} className="relative min-w-0 pb-6 pl-7 last:pb-0">
                {index !== events.length - 1 && (
                  <span aria-hidden="true" className="absolute bottom-0 left-[5px] top-3 w-px bg-border" />
                )}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 top-1.5 size-3 rounded-full border-2 ${event.type === "CLOSE" || event.type === "AUTO_CLOSE" || event.type === "LEGACY_CLOSE" ? "border-slate-400 bg-background" : "border-primary bg-primary/10"}`}
                />
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                  <h3 className="text-sm font-semibold">
                    {eventLabels[event.type] || "Cập nhật phiên"}
                    {event.type === "REOPEN" && event.reopenNumber ? ` · Lần ${event.reopenNumber}` : ""}
                  </h3>
                  <time dateTime={event.occurredAt} className="text-xs leading-6 text-muted-foreground">
                    {formatTime(event.occurredAt)}
                  </time>
                </div>
                <p className="mt-1 break-words text-sm text-muted-foreground">{actor}</p>
                {event.autoCloseAt &&
                  (event.type === "OPEN" || event.type === "AUTO_OPEN" || event.type === "REOPEN") && (
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      Hạn tự đóng khi mở: {formatTime(event.autoCloseAt)}
                    </p>
                  )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

export default function TeacherAttendanceHistoryPage() {
  const userId = useCurrentUserStore((state) => state.user?.id);
  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<SessionHistory | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const invalidDates = Boolean(filters.from && filters.to && filters.from > filters.to);
  const hasFilters = Object.values(filters).some(Boolean);
  const query = useQuery({
    queryKey: ["teacher", userId, "attendance-history", filters, page],
    queryFn: async ({ signal }) =>
      (
        await axiosInstance.get<HistoryPage>("/teacher/attendance-history", {
          params: {
            courseClassId: filters.courseClassId || undefined,
            status: filters.status || undefined,
            from: filters.from || undefined,
            to: filters.to || undefined,
            page,
            size: 20
          },
          signal,
          silent: true
        })
      ).data,
    enabled: Boolean(userId) && !invalidDates,
    placeholderData: keepPreviousData,
    retry: false,
    refetchInterval: 30000
  });

  function changeFilter(name: keyof typeof emptyFilters, value: string) {
    setFilters((previous) => ({ ...previous, [name]: value }));
    setPage(0);
  }

  const loading = query.isPending || query.isPlaceholderData;
  const data = query.data;

  return (
    <div className="workspace-page">
      <PageHeader
        title="Lịch sử mở điểm danh"
        description="Theo dõi từng phiên, người mở và các lần mở lại, đóng điểm danh. Thời gian hiển thị theo giờ Việt Nam."
        actions={
          <Button
            variant="outline"
            className="min-h-11"
            disabled={query.isFetching || invalidDates}
            onClick={() => void query.refetch()}
          >
            <RefreshCw
              aria-hidden="true"
              className={query.isFetching ? "animate-spin motion-reduce:animate-none" : ""}
            />
            {query.isFetching ? "Đang cập nhật…" : "Làm mới"}
          </Button>
        }
      />

      <section className="workspace-panel" aria-label="Lọc lịch sử mở điểm danh">
        <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <label className="grid min-w-0 gap-2 text-sm font-medium">
            Lớp học phần
            <select
              className={controlClass}
              value={filters.courseClassId}
              onChange={(event) => changeFilter("courseClassId", event.target.value)}
            >
              <option value="">Tất cả lớp</option>
              {data?.classes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.code}
                  {item.courseName ? ` · ${item.courseName}` : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="grid min-w-0 gap-2 text-sm font-medium">
            Trạng thái phiên
            <select
              className={controlClass}
              value={filters.status}
              onChange={(event) => changeFilter("status", event.target.value)}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="OPEN">Chưa đóng</option>
              <option value="CLOSED">Đã đóng</option>
            </select>
          </label>
          <label className="grid min-w-0 gap-2 text-sm font-medium">
            Ngày học từ
            <input
              type="date"
              className={controlClass}
              value={filters.from}
              onChange={(event) => changeFilter("from", event.target.value)}
              aria-invalid={invalidDates}
              aria-describedby={invalidDates ? "teacher-history-date-error" : undefined}
            />
          </label>
          <label className="grid min-w-0 gap-2 text-sm font-medium">
            Ngày học đến
            <input
              type="date"
              className={controlClass}
              value={filters.to}
              onChange={(event) => changeFilter("to", event.target.value)}
              aria-invalid={invalidDates}
              aria-describedby={invalidDates ? "teacher-history-date-error" : undefined}
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 sm:px-5">
          {invalidDates ? (
            <p id="teacher-history-date-error" role="alert" className="text-sm text-destructive">
              Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {loading
                ? "Đang tải lịch sử…"
                : query.isError
                  ? "Chưa tải được lịch sử"
                  : `${data?.total ?? 0} phiên điểm danh${hasFilters ? " phù hợp" : " đã lưu"}`}
            </p>
          )}
          {hasFilters && (
            <Button
              variant="ghost"
              className="min-h-11"
              onClick={() => {
                setFilters(emptyFilters);
                setPage(0);
              }}
            >
              Xóa bộ lọc
            </Button>
          )}
        </div>
      </section>

      {!invalidDates && (
        <section
          className="workspace-panel overflow-hidden"
          aria-label="Danh sách phiên điểm danh"
          aria-busy={query.isFetching}
        >
          {query.isError ? (
            <div className="p-5">
              <ErrorNotice error={query.error} retry={() => void query.refetch()} />
            </div>
          ) : loading ? (
            <p role="status" className="px-5 py-12 text-center text-sm text-muted-foreground">
              Đang tải các phiên điểm danh…
            </p>
          ) : data?.items.length === 0 ? (
            <div className="space-y-3 px-5 py-12 text-center">
              <History aria-hidden="true" className="mx-auto size-8 text-muted-foreground" />
              <h2 className="font-semibold">
                {hasFilters ? "Không có phiên phù hợp" : "Chưa có lịch sử mở điểm danh"}
              </h2>
              <p className="text-sm text-muted-foreground">
                {hasFilters
                  ? "Thử thay đổi lớp, trạng thái hoặc khoảng ngày học."
                  : "Các phiên được mở từ lịch dạy sẽ xuất hiện tại đây."}
              </p>
              {!hasFilters && (
                <Button asChild variant="outline" className="min-h-11">
                  <Link to="/teacher">Xem lịch dạy</Link>
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y">
              {data?.items.map((session) => {
                const overdue =
                  session.status === "OPEN" &&
                  session.autoCloseAt &&
                  new Date(session.autoCloseAt).getTime() <= query.dataUpdatedAt;
                return (
                  <article key={session.sessionId} className="min-w-0 space-y-4 p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 basis-52">
                        <p className="mb-1 break-words text-xs font-medium text-muted-foreground">
                          {session.classCode}
                          {session.courseCode ? ` · ${session.courseCode}` : ""}
                        </p>
                        <h2 className="break-words font-display text-base font-bold">
                          {session.courseName || "Buổi điểm danh"}
                        </h2>
                      </div>
                      <span
                        className={`max-w-full rounded-md px-2.5 py-1 text-xs font-semibold ${session.status === "CLOSED" ? "bg-muted text-muted-foreground" : overdue ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}
                      >
                        {session.status === "CLOSED" ? "Đã đóng" : overdue ? "Chờ đóng tự động" : "Đang mở điểm danh"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                      <span className="inline-flex items-center gap-2">
                        <CalendarDays aria-hidden="true" className="size-4 shrink-0" />
                        {formatDate(session.date)}
                      </span>
                      <span className="inline-flex flex-wrap items-center gap-2">
                        <Clock3 aria-hidden="true" className="size-4 shrink-0" />
                        Tiết {session.startTiet}–{session.endTiet}
                        {session.startTime && session.endTime
                          ? ` · ${session.startTime.slice(0, 5)}–${session.endTime.slice(0, 5)}`
                          : ""}
                      </span>
                      {session.roomName && (
                        <span className="inline-flex min-w-0 items-center gap-2 break-words">
                          <MapPin aria-hidden="true" className="size-4 shrink-0" />
                          {session.roomName}
                        </span>
                      )}
                    </div>
                    <div className="grid gap-3 rounded-lg bg-muted/40 p-3 text-sm sm:grid-cols-2 xl:grid-cols-3">
                      <div>
                        <p className="text-xs text-muted-foreground">Bắt đầu phiên</p>
                        <p className="mt-1 font-medium">{formatTime(session.startedAt)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {session.status === "CLOSED" ? "Đóng gần nhất" : "Hạn tự đóng"}
                        </p>
                        <p className="mt-1 font-medium">
                          {formatTime(session.status === "CLOSED" ? session.closedAt : session.autoCloseAt)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Số lần mở lại</p>
                        <p className="mt-1 font-medium">
                          {session.reopenCount} lần
                          {session.legacyHistory && (
                            <span className="ml-2 font-normal text-muted-foreground">· Có dữ liệu cũ</span>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="outline"
                        className="min-h-11"
                        aria-haspopup="dialog"
                        onClick={(event) => {
                          triggerRef.current = event.currentTarget;
                          setSelected(session);
                        }}
                      >
                        <History aria-hidden="true" />
                        Xem nhật ký
                      </Button>
                      <Button asChild variant="ghost" className="min-h-11">
                        <Link to={`/teacher/session/${session.sessionId}`}>Xem phiên điểm danh</Link>
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          {!loading && !query.isError && data && data.totalPages > 1 && (
            <nav
              aria-label="Phân trang lịch sử"
              className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-4 sm:px-5"
            >
              <p className="text-sm text-muted-foreground">
                Trang {data.page + 1} / {data.totalPages}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  className="min-h-11"
                  disabled={page === 0 || query.isFetching}
                  onClick={() => setPage((value) => Math.max(0, value - 1))}
                >
                  <ChevronLeft aria-hidden="true" />
                  Trước
                </Button>
                <Button
                  variant="outline"
                  className="min-h-11"
                  disabled={page + 1 >= data.totalPages || query.isFetching}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Sau
                  <ChevronRight aria-hidden="true" />
                </Button>
              </div>
            </nav>
          )}
        </section>
      )}

      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent
          className="max-w-2xl rounded-xl p-4 transition-none sm:p-6"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            triggerRef.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle className="leading-7">Nhật ký mở và đóng điểm danh</DialogTitle>
            <DialogDescription className="break-words leading-6">
              {selected
                ? `${selected.classCode} · ${selected.courseName || selected.courseCode || "Buổi học"} · ${formatDate(selected.date)} · Tiết ${selected.startTiet}–${selected.endTiet}`
                : "Chi tiết phiên điểm danh"}
            </DialogDescription>
          </DialogHeader>
          {selected && <EventTimeline key={selected.sessionId} sessionId={selected.sessionId} />}
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setSelected(null)}>
              Đóng nhật ký
            </Button>
            {selected && (
              <Button asChild className="min-h-11">
                <Link to={`/teacher/session/${selected.sessionId}`}>Xem phiên điểm danh</Link>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
