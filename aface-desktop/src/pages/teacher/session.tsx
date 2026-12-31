import { useCallback, useEffect, useRef, useState } from "react";

import { useAttendanceSocket } from "@/hooks/use-attendance-socket";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  Clipboard,
  ClipboardList,
  RefreshCw,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/page-sections";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  secondsRemaining,
  teacherApi,
  useTeacherSession,
} from "./teacher-data";
import type { SessionDetail } from "./teacher-data";
import {
  AttendanceStats,
  AttendanceTable,
  ErrorNotice,
  SessionHeading,
} from "./teacher-ui";
import { VideoReviews } from "./video-reviews";

export default function TeacherSessionPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const detail = useTeacherSession(id);
  const session = detail.data?.session;
  const records = detail.data?.records ?? [];
  const [now, setNow] = useState(Date.now);
  const [confirmClose, setConfirmClose] = useState(false);
  const lastAutoRefresh = useRef("");
  const closed = session?.status === "CLOSED";
  const timeLeft = secondsRemaining(session?.expiresAt, now);

  const refresh = useMutation({
    mutationFn: () => teacherApi.refresh(id!),
    onMutate: () =>
      queryClient.cancelQueries({
        predicate: (query) =>
          query.queryKey[0] === "teacher" &&
          query.queryKey[2] === "session" &&
          query.queryKey[3] === id,
      }),
    onSuccess: (updated) => {
      queryClient.setQueriesData<SessionDetail>(
        {
          predicate: (query) =>
            query.queryKey[0] === "teacher" &&
            query.queryKey[2] === "session" &&
            query.queryKey[3] === id,
        },
        (old) => (old ? { ...old, session: updated } : old),
      );
      setNow(Date.now());
    },
    onError: () => {
      void detail.refetch();
    },
  });
  const finish = useMutation({
    mutationFn: () => teacherApi.close(id!),
    onMutate: () =>
      queryClient.cancelQueries({
        predicate: (query) =>
          query.queryKey[0] === "teacher" &&
          query.queryKey[2] === "session" &&
          query.queryKey[3] === id,
      }),
    onSuccess: () => {
      toast.success("Đã kết thúc và lưu kết quả điểm danh.");
      void queryClient.invalidateQueries({ queryKey: ["teacher"] });
      navigate(`/teacher/reports?sessionId=${id}`);
    },
  });
  const reopen = useMutation({
    mutationFn: () => teacherApi.reopen(id!),
    onSuccess: () => {
      toast.success("Đã mở lại điểm danh theo cấu hình.");
      void queryClient.invalidateQueries({ queryKey: ["teacher"] });
    },
  });
  const handleSocket = useCallback(() => {
    void queryClient.invalidateQueries({
      predicate: (query) =>
        query.queryKey[0] === "teacher" &&
        query.queryKey[2] === "session" &&
        query.queryKey[3] === id,
    });
  }, [id, queryClient]);
  useAttendanceSocket(
    session?.status === "OPEN" ? id : undefined,
    handleSocket,
  );

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const { mutate: refreshQr, isPending: refreshing } = refresh;
  useEffect(() => {
    if (
      !session ||
      !session.attendanceAllowed ||
      timeLeft > 0 ||
      refreshing ||
      finish.isPending ||
      detail.isError
    )
      return;
    const key = `${session.sessionId}:${session.expiresAt}`;
    if (lastAutoRefresh.current === key) return;
    lastAutoRefresh.current = key;
    refreshQr();
  }, [
    session,
    timeLeft,
    refreshing,
    refreshQr,
    finish.isPending,
    detail.isError,
  ]);

  const copyCode = async () => {
    if (!session?.qrToken || timeLeft <= 0 || closed) return;
    try {
      await navigator.clipboard.writeText(session.qrToken);
      toast.success("Đã sao chép mã điểm danh.");
    } catch {
      toast.error(
        "Không thể sao chép. Sinh viên có thể quét mã QR trên màn hình.",
      );
    }
  };

  return (
    <div className="workspace-page">
      <PageHeader
        title="Điểm danh buổi học"
        description="Quản lý mã QR và theo dõi kết quả của sinh viên."
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/teacher">
                <ArrowLeft aria-hidden="true" />
                Lịch giảng dạy
              </Link>
            </Button>
            <Button
              variant="outline"
              className="min-h-11"
              disabled={detail.isFetching || refreshing || finish.isPending}
              onClick={() => void detail.refetch()}
            >
              <RefreshCw aria-hidden="true" />
              {detail.isFetching ? "Đang cập nhật…" : "Cập nhật danh sách"}
            </Button>
          </>
        }
      />
      {detail.isPending && (
        <p
          role="status"
          className="workspace-panel p-8 text-center text-slate-600"
        >
          Đang tải buổi điểm danh…
        </p>
      )}
      {detail.isError && (
        <ErrorNotice error={detail.error} retry={() => void detail.refetch()} />
      )}
      {session && (
        <>
          <section className="workspace-panel">
            <div className="px-4 py-4 sm:px-5">
              <SessionHeading session={session} />
            </div>
            <AttendanceStats
              records={records}
              closed={Boolean(closed)}
              embedded
            />
          </section>
          <VideoReviews sessionId={session.sessionId} />
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(260px,0.48fr)_minmax(0,1fr)]">
            <section className="min-w-0 workspace-panel p-5">
              {closed ? (
                <div className="space-y-4 text-center">
                  <CheckCircle2
                    aria-hidden="true"
                    className="mx-auto h-10 w-10 text-emerald-700"
                  />
                  <h2 className="font-bold">Buổi điểm danh đã kết thúc</h2>
                  <p className="text-sm text-slate-600">
                    Mã điểm danh đã ngừng hoạt động. Bạn có thể xem lại kết quả
                    và tải Excel.
                  </p>
                  <Button asChild className="min-h-11 w-full">
                    <Link to={`/teacher/reports?sessionId=${id}`}>
                      <ClipboardList aria-hidden="true" />
                      Xem kết quả
                    </Link>
                  </Button>
                  <Button
                    variant="outline"
                    className="min-h-11 w-full"
                    disabled={reopen.isPending || !session.canReopen}
                    onClick={() => reopen.mutate()}
                  >
                    {reopen.isPending ? "Đang mở lại…" : "Mở lại điểm danh"}
                  </Button>
                  {!session.canReopen && (
                    <p className="text-sm text-slate-600">
                      Chưa được phép mở lại hoặc đã hết thời hạn, số lần theo
                      cấu hình của quản trị viên.
                    </p>
                  )}
                  {reopen.isError && <ErrorNotice error={reopen.error} />}
                </div>
              ) : !session.attendanceAllowed ? (
                <div className="space-y-4 text-center">
                  <h2 className="font-bold">Hiện không thể điểm danh</h2>
                  <p className="text-sm text-slate-600">
                    Phiên đã hết thời gian hoặc không còn đáp ứng cấu hình của
                    quản trị viên.
                  </p>
                  <Button
                    className="min-h-11 w-full"
                    onClick={() => setConfirmClose(true)}
                    disabled={finish.isPending || detail.isError}
                  >
                    Kết thúc và lưu kết quả
                  </Button>
                </div>
              ) : (
                <>
                  <h2 className="text-center font-bold">
                    Mã điểm danh của buổi học
                  </h2>
                  <p className="mt-1 text-center text-sm text-slate-600">
                    Mã tự thay mới khi hết hạn.
                  </p>
                  {session.autoCloseAt && (
                    <p className="mt-2 text-center text-sm text-slate-700">
                      Tự đóng lúc{" "}
                      {new Date(session.autoCloseAt).toLocaleTimeString(
                        "vi-VN",
                        {
                          timeZone: "Asia/Ho_Chi_Minh",
                          hour: "2-digit",
                          minute: "2-digit",
                        },
                      )}{" "}
                      (giờ Việt Nam)
                    </p>
                  )}
                  <div className="mx-auto my-4 flex aspect-square w-full max-w-80 items-center justify-center border border-slate-200 bg-white p-3">
                    {session.qrToken &&
                    timeLeft > 0 &&
                    !detail.isError &&
                    !finish.isPending ? (
                      <QRCodeSVG
                        value={session.qrToken}
                        size={256}
                        marginSize={4}
                        title="Mã QR điểm danh buổi học"
                        className="h-auto w-full"
                      />
                    ) : (
                      <p
                        role="status"
                        className="text-center text-sm text-slate-600"
                      >
                        {finish.isPending
                          ? "Đang kết thúc và lưu kết quả…"
                          : refreshing
                            ? "Đang tạo mã mới…"
                            : "Mã chưa sẵn sàng. Vui lòng cập nhật lại."}
                      </p>
                    )}
                  </div>
                  <p
                    className={`text-center text-sm font-semibold ${timeLeft <= 5 ? "text-amber-800" : "text-slate-700"}`}
                  >
                    {timeLeft > 0 && !detail.isError
                      ? `Mã còn hiệu lực trong ${timeLeft} giây`
                      : "Mã hiện tại đã ngừng hiển thị"}
                  </p>
                  <div className="mt-4 grid gap-2">
                    <Button
                      variant="outline"
                      className="min-h-11"
                      onClick={() => void copyCode()}
                      disabled={
                        !session.qrToken ||
                        timeLeft <= 0 ||
                        detail.isError ||
                        finish.isPending ||
                        refreshing
                      }
                    >
                      <Clipboard aria-hidden="true" />
                      Sao chép mã điểm danh
                    </Button>
                    <Button
                      variant="ghost"
                      className="min-h-11"
                      onClick={() => refreshQr()}
                      disabled={
                        refreshing || finish.isPending || detail.isError
                      }
                    >
                      <RefreshCw aria-hidden="true" />
                      {refreshing ? "Đang tạo mã…" : "Tạo mã mới"}
                    </Button>
                  </div>
                  {refresh.isError && (
                    <div className="mt-3">
                      <ErrorNotice error={refresh.error} />
                    </div>
                  )}
                  <div className="mt-5 border-t pt-5">
                    <p className="mb-3 text-sm text-slate-600">
                      Khi kết thúc, sinh viên chưa điểm danh sẽ được lưu là
                      vắng.
                    </p>
                    <Button
                      className="min-h-11 w-full"
                      onClick={() => setConfirmClose(true)}
                      disabled={
                        refreshing || finish.isPending || detail.isError
                      }
                    >
                      Kết thúc và lưu kết quả
                    </Button>
                  </div>
                </>
              )}
              <p className="mt-5 text-center text-xs text-slate-500">
                {detail.isError
                  ? "Chưa thể đồng bộ dữ liệu mới nhất."
                  : "Danh sách được lấy từ kết quả đã lưu trên hệ thống."}
              </p>
            </section>
            <div className="min-w-0">
              <AttendanceTable records={records} closed={Boolean(closed)} />
            </div>
          </div>
        </>
      )}
      <Dialog
        open={confirmClose}
        onOpenChange={(open) => {
          if (!finish.isPending) setConfirmClose(open);
        }}
      >
        <DialogContent className="max-w-[calc(100%_-_2rem)] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Kết thúc buổi điểm danh?</DialogTitle>
            <DialogDescription>
              Mã QR sẽ ngừng hoạt động. Hệ thống lưu các lượt đã điểm danh và
              ghi nhận vắng cho sinh viên còn lại trong lớp.
            </DialogDescription>
          </DialogHeader>
          {finish.isError && <ErrorNotice error={finish.error} />}
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              className="min-h-11"
              disabled={finish.isPending}
              onClick={() => setConfirmClose(false)}
            >
              Tiếp tục điểm danh
            </Button>
            <Button
              className="min-h-11"
              disabled={finish.isPending}
              onClick={() => finish.mutate()}
            >
              {finish.isPending ? "Đang lưu kết quả…" : "Xác nhận kết thúc"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
