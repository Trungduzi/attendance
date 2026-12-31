import { useCallback, useEffect, useRef, useState } from "react";

import { useGeolocation } from "@/hooks/use-geolocation";
import { haversineMeters } from "@/lib/haversine";
import axiosInstance from "@/services/api/axios";
import { useCurrentUserStore } from "@/store/current-user.store";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  Clock3,
  MapPin,
  QrCode,
  RefreshCw,
  ScanFace,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import type Webcam from "react-webcam";
import { toast } from "sonner";

import { PageHeader } from "@/components/common/page-sections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { AutoFaceCamera } from "./auto-face-camera";
import { QrScanner } from "./qr-scanner";
import type { StudentSchedule } from "./student-data";
import {
  attendanceMessage,
  canAttend,
  displayDate,
  todayInVietnam,
  useStudentSchedules,
} from "./student-data";

interface RetryRequest {
  sessionId: string;
  scheduleId: string;
  date: string;
  startTiet: number;
  endTiet: number;
  classCode: string;
  courseName: string | null;
  reason: string | null;
  canSubmit: boolean;
}

interface AttendanceResult {
  sessionId: string;
  status: "PRESENT" | "LATE" | "REVIEW";
  message: string;
  faceConfidence?: number;
  distanceM?: number;
}

export default function StudentAttendPage() {
  const [params] = useSearchParams();
  const scheduleId = params.get("scheduleId") || "";
  return <AttendanceForSchedule key={scheduleId} scheduleId={scheduleId} />;
}

function AttendanceForSchedule({ scheduleId }: { scheduleId: string }) {
  const queryClient = useQueryClient();
  const schedules = useStudentSchedules();
  const selected = schedules.data?.find((item) => item.id === scheduleId);
  const canAttempt = !!selected && canAttend(selected);
  const userId = useCurrentUserStore((state) => state.user?.id);
  const reviews = useQuery({
    queryKey: ["student", userId, "video-reviews", scheduleId],
    enabled: Boolean(scheduleId),
    queryFn: async ({ signal }) =>
      (
        await axiosInstance.get<
          {
            id: string;
            status: "PENDING" | "APPROVED" | "REJECTED";
            reason: string;
            decisionReason?: string;
          }[]
        >("/student/attendance/reviews", {
          params: { scheduleId },
          signal,
          silent: true,
        })
      ).data,
    refetchInterval: 5000,
    retry: false,
  });
  const [submittedForReview, setSubmittedForReview] = useState(false);
  const pendingReview =
    submittedForReview &&
    canAttempt &&
    !reviews.data?.some((item) => item.status !== "PENDING");
  const latestDecision = reviews.data?.find(
    (item) => item.status !== "PENDING",
  );
  useEffect(() => {
    if (reviews.data?.some((item) => item.status !== "PENDING"))
      void queryClient.invalidateQueries({
        queryKey: ["student", userId, "schedules"],
      });
  }, [reviews.data, queryClient, userId]);
  const retries = useQuery({
    queryKey: ["student", userId, "attendance-retries"],
    queryFn: async ({ signal }) =>
      (
        await axiosInstance.get<RetryRequest[]>(
          "/student/attendance/retry-requests",
          { signal, silent: true },
        )
      ).data,
    refetchInterval: 15000,
    retry: false,
  });
  const [qrToken, setQrToken] = useState("");
  const [qrInput, setQrInput] = useState("");
  const [qrExpiresAt, setQrExpiresAt] = useState<number | null>(null);
  const [scanningQr, setScanningQr] = useState(false);
  const [checkingQr, setCheckingQr] = useState(false);
  const [qrError, setQrError] = useState("");
  const [attendanceError, setAttendanceError] = useState("");
  const [loading, setLoading] = useState(false);
  const faceStatus = useQuery({
    queryKey: ["student", userId, "face-status"],
    enabled: canAttempt,
    queryFn: async ({ signal }) =>
      (
        await axiosInstance.get<{ enrolled?: boolean }>(
          "/student/face/status",
          { signal, silent: true },
        )
      ).data,
    retry: false,
  });
  const faceReady = faceStatus.isSuccess
    ? faceStatus.data.enrolled === true
    : null;
  const submittingRef = useRef(false);
  const qrRequest = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const webcamRef = useRef<Webcam>(null);
  const scanSectionRef = useRef<HTMLElement>(null);
  const focusedTicket = useRef("");
  const {
    position,
    error: gpsError,
    getPosition,
    loading: gpsLoading,
  } = useGeolocation();

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      qrRequest.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (scheduleId && canAttempt) getPosition();
  }, [getPosition, scheduleId, canAttempt]);

  useEffect(() => {
    if (
      !qrToken ||
      qrExpiresAt == null ||
      loading ||
      checkingQr ||
      attendanceError
    )
      return;
    const timeout = window.setTimeout(
      () => {
        setQrToken("");
        setQrExpiresAt(null);
        setQrError(
          "Phiên quét đã hết hạn. Vui lòng quét mã mới của giảng viên.",
        );
      },
      Math.max(0, qrExpiresAt - Date.now()),
    );
    return () => window.clearTimeout(timeout);
  }, [qrToken, qrExpiresAt, loading, checkingQr, attendanceError]);

  const validateQr = async (raw: string, retry = false) => {
    if (
      qrRequest.current ||
      submittingRef.current ||
      !canAttempt ||
      pendingReview
    )
      return;
    const code = raw.trim();
    setScanningQr(false);
    setQrError("");
    if (!retry) {
      setQrToken("");
      setQrExpiresAt(null);
      setAttendanceError("");
    }
    if (!code) {
      setQrError("Vui lòng quét hoặc nhập mã điểm danh.");
      return;
    }
    if (code.length > 4096) {
      setQrError("Mã điểm danh không hợp lệ. Vui lòng quét mã của giảng viên.");
      return;
    }
    const controller = new AbortController();
    qrRequest.current = controller;
    setCheckingQr(true);
    try {
      const response = await axiosInstance.post<{
        scanTicket: string;
        expiresAt: string;
      }>(
        "/attendance/scan/start",
        { scheduleId, qrToken: code },
        { silent: true, signal: controller.signal },
      );
      if (controller.signal.aborted || !mounted.current) return;
      const expiresAt = Date.parse(response.data.expiresAt);
      if (
        typeof response.data.scanTicket !== "string" ||
        !response.data.scanTicket.trim() ||
        !Number.isFinite(expiresAt) ||
        expiresAt <= Date.now()
      )
        throw new Error("Phiên quét đã hết hạn. Vui lòng quét lại.");
      if (retry && response.data.scanTicket === qrToken)
        throw new Error(
          "Không lấy được lượt quét mới. Vui lòng quét lại mã QR.",
        );
      setAttendanceError("");
      setQrInput(code);
      setQrExpiresAt(expiresAt);
      setQrToken(response.data.scanTicket);
    } catch (e) {
      if (!controller.signal.aborted && mounted.current) {
        const message =
          e instanceof Error
            ? e.message
            : "Không kiểm tra được mã điểm danh. Vui lòng thử lại.";
        setQrError(message);
        if (retry) {
          setQrToken("");
          setQrExpiresAt(null);
          setQrInput("");
          setAttendanceError("");
          window.requestAnimationFrame(() =>
            document
              .getElementById("attendance-code")
              ?.scrollIntoView({ block: "center" }),
          );
        }
      }
    } finally {
      if (qrRequest.current === controller) qrRequest.current = null;
      if (mounted.current) setCheckingQr(false);
    }
  };

  const distance =
    position && selected?.roomLat != null && selected.roomLng != null
      ? haversineMeters(
          position.lat,
          position.lng,
          selected.roomLat,
          selected.roomLng,
        )
      : null;
  const radius =
    selected?.roomRadiusM == null
      ? 100
      : Math.max(10, Math.min(1000, selected.roomRadiusM));
  const inside = distance == null ? null : distance <= radius;

  useEffect(() => {
    if (
      !qrToken ||
      focusedTicket.current === qrToken ||
      gpsLoading ||
      !position ||
      position.isMock ||
      inside === false ||
      faceReady !== true
    )
      return;
    focusedTicket.current = qrToken;
    scanSectionRef.current?.focus({ preventScroll: true });
    scanSectionRef.current?.scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, [qrToken, gpsLoading, position, inside, faceReady]);

  const handleAttend = useCallback(
    async (video: Blob) => {
      if (submittingRef.current) return;
      if (!canAttempt)
        return toast.error(
          "Buổi học này chưa mở điểm danh hoặc bạn đã hoàn thành.",
        );
      if (!qrToken.trim() || qrExpiresAt == null || qrExpiresAt <= Date.now()) {
        setQrToken("");
        setQrExpiresAt(null);
        setQrError("Phiên quét đã hết hạn. Vui lòng quét lại mã QR.");
        return;
      }
      if (gpsLoading || !position)
        return toast.error(
          "Vui lòng bật GPS và cho phép truy cập vị trí trước khi điểm danh",
        );
      if (position.isMock)
        return toast.error("Phát hiện vị trí giả mạo, không thể điểm danh");
      if (distance != null && inside === false) {
        return toast.error(
          `Bạn ở ngoài khu vực cho phép (cách ${distance.toFixed(0)}m, cho phép ${radius}m tại ${selected?.roomName || "phòng học"})`,
        );
      }
      if (faceReady !== true)
        return toast.error(
          faceReady === false
            ? "Chưa có hồ sơ khuôn mặt. Vui lòng liên hệ quản trị viên."
            : "Chưa kiểm tra được hồ sơ khuôn mặt. Vui lòng thử lại.",
        );
      submittingRef.current = true;
      setAttendanceError("");
      setLoading(true);
      try {
        const payload = new FormData();
        payload.append(
          "video",
          video,
          video.type.includes("mp4") ? "capture.mp4" : "capture.webm",
        );
        payload.append("scheduleId", scheduleId);
        payload.append("scanTicket", qrToken);
        payload.append("lat", String(position.lat));
        payload.append("lng", String(position.lng));
        payload.append("isMockLocation", String(position.isMock ?? false));
        payload.append("deviceInfo", navigator.userAgent);
        const { data } = await axiosInstance.post<AttendanceResult>(
          "/attendance/check-video",
          payload,
          {
            silent: true,
            timeout: 90000,
            headers: { "Content-Type": undefined },
          },
        );
        if (!mounted.current) return;
        if (
          !data.sessionId ||
          !["PRESENT", "LATE", "REVIEW"].includes(data.status)
        )
          throw new Error(
            "Chưa xác nhận được kết quả. Vui lòng kiểm tra lại lịch học.",
          );
        if (data.status === "REVIEW") {
          setSubmittedForReview(true);
          setQrToken("");
          setQrExpiresAt(null);
          queryClient.setQueryData(
            ["student", userId, "video-reviews", scheduleId],
            [{ id: "pending", status: "PENDING", reason: data.message }],
          );
          toast.info(data.message);
          void queryClient.invalidateQueries({
            queryKey: ["student", userId, "video-reviews", scheduleId],
          });
          return;
        }
        const confirmedStatus = data.status;
        toast.success(data.message || "Điểm danh thành công");
        const scheduleKey = ["student", userId, "schedules"];
        queryClient.setQueryData<StudentSchedule[]>(scheduleKey, (items) =>
          items?.map((item) =>
            item.id === scheduleId
              ? {
                  ...item,
                  sessionId: data.sessionId,
                  attendanceStatus: confirmedStatus,
                  manualOverride: false,
                }
              : item,
          ),
        );
        setQrToken("");
        setQrExpiresAt(null);
        void queryClient.invalidateQueries({
          queryKey: ["student", userId, "attendance-retries"],
        });
        void queryClient.invalidateQueries({ queryKey: scheduleKey });
      } catch (e: unknown) {
        if (!mounted.current) return;
        const err = e as {
          response?: { data?: { message?: string; msg?: string } };
          message?: string;
        };
        const msg =
          err?.response?.data?.message ||
          err?.response?.data?.msg ||
          err?.message ||
          "Điểm danh thất bại";
        // The server consumes each ticket before checking the video. Pause capture
        // until the student explicitly requests a new ticket with the current QR.
        setAttendanceError(
          /Network Error|timeout|ECONN/i.test(msg)
            ? "Mất kết nối hoặc máy chủ phản hồi chậm. Kiểm tra mạng và kết quả trên lịch học trước khi thử lại."
            : msg,
        );
        setQrExpiresAt(null);
        void queryClient.invalidateQueries({
          queryKey: ["student", userId, "schedules"],
        });
      } finally {
        submittingRef.current = false;
        if (mounted.current) setLoading(false);
      }
    },
    [
      canAttempt,
      qrToken,
      qrExpiresAt,
      gpsLoading,
      position,
      distance,
      inside,
      faceReady,
      radius,
      selected?.roomName,
      scheduleId,
      queryClient,
      userId,
      setQrToken,
      setQrExpiresAt,
      setQrError,
      setAttendanceError,
      setLoading,
      setSubmittedForReview,
    ],
  );

  if (schedules.isPending)
    return (
      <p
        role="status"
        className="workspace-panel p-6 text-sm text-muted-foreground"
      >
        Đang tải lịch học…
      </p>
    );
  if (schedules.isError)
    return (
      <div role="alert" className="workspace-panel space-y-4 p-6">
        <p>Không tải được lịch học.</p>
        <Button variant="outline" onClick={() => void schedules.refetch()}>
          Thử lại
        </Button>
      </div>
    );

  if (!scheduleId) {
    const today = todayInVietnam();
    const lessons = (schedules.data ?? [])
      .filter((item) => item.date === today || canAttend(item))
      .sort(
        (a, b) =>
          Number(canAttend(b)) - Number(canAttend(a)) ||
          a.date.localeCompare(b.date) ||
          a.startTiet - b.startTiet,
      );
    return (
      <div className="workspace-page">
        <PageHeader
          title="Điểm danh buổi học"
          description="Chọn lớp để nhập mã điểm danh hoặc xem kết quả của buổi học."
        />
        <section className="workspace-panel">
          <div className="workspace-panel-heading border-b">
            <h2 className="flex items-center gap-2 font-display text-base font-bold">
              <CalendarDays
                aria-hidden="true"
                className="size-5 text-primary"
              />
              Chọn buổi học
            </h2>
            <Button asChild variant="outline" size="sm">
              <Link to="/student">
                Xem lịch học
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
          {lessons.length ? (
            <ul className="divide-y">
              {lessons.map((item) => (
                <li key={item.id}>
                  <Link
                    className="student-form-inset flex min-w-0 items-center gap-4 transition-colors hover:bg-brand-50"
                    to={`/student/attend?scheduleId=${encodeURIComponent(item.id)}`}
                  >
                    <span className="student-date-tile" aria-hidden="true">
                      <small>THG {Number(item.date.slice(5, 7))}</small>
                      <strong>{item.date.slice(-2)}</strong>
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="sr-only">
                        {displayDate(item.date)}.{" "}
                      </span>
                      <p className="font-semibold">
                        {item.courseName || item.courseCode || item.classCode}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">
                        {item.classCode} · Tiết {item.startTiet}–{item.endTiet}{" "}
                        · {item.roomName || "Chưa có phòng"}
                      </p>
                      <p
                        className={`mt-1 text-xs font-semibold ${canAttend(item) ? "text-emerald-800" : "text-slate-600"}`}
                      >
                        {attendanceMessage(item)}
                      </p>
                    </div>
                    <ArrowRight
                      aria-hidden="true"
                      size={17}
                      className="shrink-0 text-primary"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="grid justify-items-center gap-3 px-5 py-12 text-center">
              <CalendarDays
                aria-hidden="true"
                className="size-7 text-primary"
              />
              <h3 className="font-semibold">Chưa có buổi học để điểm danh</h3>
              <p className="text-sm text-muted-foreground">
                Mở lịch học để xem các buổi sắp tới.
              </p>
            </div>
          )}
        </section>
      </div>
    );
  }
  if (!selected)
    return (
      <div role="alert" className="workspace-panel space-y-4 p-6">
        <p>Không tìm thấy buổi học trong lịch của bạn.</p>
        <Button asChild variant="outline">
          <Link to="/student">Quay lại lịch học</Link>
        </Button>
      </div>
    );
  const completed =
    selected.attendanceStatus === "PRESENT" ||
    selected.attendanceStatus === "LATE";
  const showForm = canAttempt && !pendingReview;
  const blockedReason = gpsLoading
    ? "Đang lấy vị trí…"
    : !position
      ? "Cho phép truy cập vị trí rồi bấm Lấy vị trí ở bước 2."
      : position.isMock
        ? "Hãy tắt vị trí giả và lấy lại vị trí ở bước 2."
        : inside === false
          ? "Bạn đang ngoài phạm vi lớp học. Đến gần phòng rồi lấy lại vị trí."
          : faceReady === false
            ? "Chưa có ảnh hồ sơ. Kiểm tra khuôn mặt trước khi quét."
            : faceReady == null
              ? faceStatus.isError
                ? "Không tải được hồ sơ. Bấm Thử tải lại hồ sơ."
                : "Đang kiểm tra hồ sơ khuôn mặt…"
              : "";
  const requirements = [
    {
      name: "Mã điểm danh",
      value: attendanceError
        ? "Cần quét lại"
        : qrToken
          ? "Đã xác nhận"
          : "Chưa xác nhận",
      ready: Boolean(qrToken && !attendanceError),
    },
    {
      name: "Vị trí",
      value: gpsLoading
        ? "Đang định vị"
        : inside === false
          ? "Ngoài phạm vi"
          : position && !position.isMock
            ? "Đã lấy"
            : "Chưa sẵn sàng",
      ready: !!position && !position.isMock && inside !== false,
    },
    {
      name: "Hồ sơ khuôn mặt",
      value:
        faceReady === true
          ? "Đã đăng ký"
          : faceReady === false
            ? "Chưa đăng ký"
            : "Chưa xác định",
      ready: faceReady === true,
    },
  ];

  return (
    <div className="workspace-page">
      <PageHeader
        title="Điểm danh buổi học"
        description={
          showForm
            ? "Quét mã của giảng viên và xác thực tại phòng học."
            : "Thông tin buổi học và kết quả điểm danh của bạn."
        }
        actions={
          <Button asChild variant="outline">
            <Link to="/student/attend">
              <CalendarDays aria-hidden="true" />
              Chọn buổi khác
            </Link>
          </Button>
        }
      />
      <section className="workspace-panel">
        <header className="student-form-inset flex flex-wrap items-start justify-between gap-3 border-b">
          <div className="flex min-w-0 items-start gap-4">
            <span className="student-date-tile" aria-hidden="true">
              <small>THG {Number(selected.date.slice(5, 7))}</small>
              <strong>{selected.date.slice(-2)}</strong>
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-muted-foreground">
                {selected.classCode}
              </p>
              <h2 className="mt-1 font-display text-xl font-bold">
                {selected.courseName || selected.courseCode || "Buổi học"}
              </h2>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs leading-5 text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 capitalize">
                  <CalendarDays aria-hidden="true" size={14} />
                  {displayDate(selected.date)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock3 aria-hidden="true" size={14} />
                  Tiết {selected.startTiet}–{selected.endTiet}
                  {selected.startTime && selected.endTime
                    ? ` · ${selected.startTime.slice(0, 5)}–${selected.endTime.slice(0, 5)}`
                    : ""}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin aria-hidden="true" size={14} />
                  {selected.roomName || "Chưa có phòng"}
                </span>
              </div>
            </div>
          </div>
          <span
            className={`rounded-sm px-2 py-1 text-xs font-semibold ${completed || canAttempt ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-700"}`}
          >
            {completed ? "Đã điểm danh" : attendanceMessage(selected)}
          </span>
        </header>
        {retries.isError && (
          <div
            role="alert"
            className="student-form-inset border-b border-rose-200 bg-rose-50 text-sm text-rose-800"
          >
            Không tải được yêu cầu điểm danh lại.{" "}
            <button
              className="font-semibold underline"
              onClick={() => void retries.refetch()}
            >
              Thử lại
            </button>
          </div>
        )}
        {!pendingReview &&
          retries.data
            ?.filter((request) => request.scheduleId === scheduleId)
            .map((request) => (
              <section
                key={request.sessionId}
                className="student-form-inset flex items-start gap-3 border-b border-amber-200 bg-amber-50 text-sm text-amber-950"
              >
                <CircleAlert aria-hidden="true" className="size-5 shrink-0" />
                <div>
                  <h2 className="font-semibold">
                    Giảng viên yêu cầu điểm danh lại
                  </h2>
                  {request.reason && (
                    <p className="mt-1">Lý do: {request.reason}</p>
                  )}
                  <p className="mt-1">
                    {request.canSubmit
                      ? "Quét mã hiện tại rồi quét lại khuôn mặt để gửi ảnh mới."
                      : "Phiên chưa mở hoặc đã hết thời gian. Vui lòng liên hệ giảng viên."}
                  </p>
                </div>
              </section>
            ))}
        {reviews.isError && (
          <div
            role="alert"
            className="student-form-inset border-b text-sm text-rose-700"
          >
            Chưa tải được trạng thái giảng viên duyệt.{" "}
            <Button
              variant="outline"
              size="sm"
              onClick={() => void reviews.refetch()}
            >
              Thử lại
            </Button>
          </div>
        )}
        {!pendingReview && latestDecision && (
          <div
            role="status"
            className="student-form-inset space-y-1 border-b bg-muted/30 text-sm"
          >
            <p className="font-semibold">Giảng viên đã kiểm tra yêu cầu</p>
            <p>
              {latestDecision.decisionReason ||
                "Kết quả đã được cập nhật vào buổi học."}
            </p>
          </div>
        )}
        {pendingReview ? (
          <div
            role="status"
            className="student-form-inset space-y-3 bg-amber-50 text-amber-950"
          >
            <h2 className="flex items-center gap-2 font-semibold">
              <Clock3 aria-hidden="true" />
              Đang chờ giảng viên kiểm tra
            </h2>
            <p className="text-sm">
              Video đã được gửi. AI chưa đủ chắc chắn để tự ghi nhận có mặt;
              giảng viên sẽ kiểm tra ảnh và cập nhật kết quả. Bạn có thể tự quét
              lại trong thời gian buổi điểm danh còn mở.
            </p>
            <Button
              variant="outline"
              onClick={() => {
                void reviews.refetch();
                void schedules.refetch();
              }}
            >
              Kiểm tra kết quả
            </Button>{" "}
            <Button onClick={() => setSubmittedForReview(false)}>
              Quét lại
            </Button>
          </div>
        ) : showForm ? (
          <div className="workspace-columns student-form-sheet">
            <div className="min-w-0 divide-y bg-card">
              <section className="student-form-inset">
                <StepTitle number={1} title="Quét mã điểm danh" />
                {qrToken ? (
                  <div
                    role="status"
                    className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
                  >
                    <span className="flex items-center gap-2 font-semibold">
                      <CheckCircle2 aria-hidden="true" size={18} />
                      {attendanceError
                        ? "Cần xác nhận lại mã trước lượt tiếp theo"
                        : "Mã hợp lệ cho buổi học này"}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={loading || checkingQr}
                      onClick={() => {
                        setAttendanceError("");
                        setQrToken("");
                        setQrExpiresAt(null);
                        setQrInput("");
                      }}
                    >
                      Quét mã khác
                    </Button>
                  </div>
                ) : (
                  <>
                    <p className="mt-3 text-sm text-muted-foreground">
                      Quét mã QR trên màn hình của giảng viên để mở bước xác
                      thực khuôn mặt.
                    </p>
                    {!scanningQr && (
                      <Button
                        className="mt-3 min-h-11"
                        disabled={checkingQr}
                        onClick={() => {
                          setQrError("");
                          setScanningQr(true);
                        }}
                      >
                        <QrCode aria-hidden="true" />
                        Quét mã QR
                      </Button>
                    )}
                    {scanningQr && (
                      <QrScanner
                        onClose={() => setScanningQr(false)}
                        onScan={(code) => {
                          void validateQr(code);
                        }}
                      />
                    )}
                    <label
                      htmlFor="attendance-code"
                      className="mt-4 mb-2 block text-sm font-medium"
                    >
                      Hoặc dán mã do giảng viên cung cấp
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        id="attendance-code"
                        value={qrInput}
                        onChange={(event) => {
                          setQrInput(event.target.value);
                          setQrError("");
                        }}
                        autoComplete="off"
                        placeholder="Dán mã điểm danh vào đây"
                      />
                      <Button
                        variant="outline"
                        className="min-h-11"
                        disabled={checkingQr || !qrInput.trim()}
                        onClick={() => void validateQr(qrInput)}
                      >
                        {checkingQr ? "Đang kiểm tra…" : "Xác nhận mã"}
                      </Button>
                    </div>
                    {checkingQr && (
                      <p
                        role="status"
                        className="mt-2 text-sm text-muted-foreground"
                      >
                        Đang kiểm tra mã với buổi học…
                      </p>
                    )}
                  </>
                )}
                {qrToken && qrExpiresAt && !loading && (
                  <TicketCountdown expiresAt={qrExpiresAt} />
                )}
                {qrError && (
                  <p role="alert" className="mt-3 text-sm text-rose-700">
                    {qrError}
                  </p>
                )}
              </section>
              <section className="student-form-inset">
                <StepTitle number={2} title="Xác nhận vị trí" />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div role="status" className="text-sm">
                    <p className="font-semibold">
                      {gpsLoading
                        ? "Đang lấy vị trí…"
                        : position?.isMock
                          ? "Không thể sử dụng vị trí này"
                          : position
                            ? "Đã lấy vị trí"
                            : "Chưa có vị trí"}
                    </p>
                    {position?.accuracy != null && (
                      <p className="mt-1 text-muted-foreground">
                        Độ chính xác khoảng ±{position.accuracy.toFixed(0)} m.
                      </p>
                    )}
                    {distance != null && (
                      <p className="mt-1 text-muted-foreground">
                        Cách {selected.roomName || "phòng học"} khoảng{" "}
                        {distance.toFixed(0)} m.
                      </p>
                    )}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={getPosition}
                    disabled={gpsLoading || loading}
                  >
                    <RefreshCw aria-hidden="true" />
                    {position ? "Lấy lại vị trí" : "Lấy vị trí"}
                  </Button>
                </div>
                {gpsError && (
                  <p role="alert" className="mt-2 text-sm text-rose-700">
                    {gpsError}
                  </p>
                )}
                {inside === false && (
                  <p role="alert" className="mt-2 text-sm text-rose-700">
                    Bạn đang ngoài phạm vi {radius} m. Hãy đến gần phòng học và
                    thử lại.
                  </p>
                )}
              </section>
              <section
                ref={scanSectionRef}
                tabIndex={-1}
                aria-label="Quét khuôn mặt"
                className="student-form-inset scroll-mt-20"
              >
                <StepTitle number={3} title="Quét khuôn mặt" />
                <p className="mb-4 mt-3 text-sm leading-6 text-muted-foreground">
                  Bạn có 20 giây để căn mặt. Nhìn thẳng, tránh ngược sáng. Khi
                  mặt ổn định, hệ thống tự ghi 2,4 giây video và gửi xác thực.
                </p>
                {qrToken ? (
                  <>
                    {attendanceError && (
                      <div className="mb-3 space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                        <div role="alert">
                          <p className="font-semibold">
                            Chưa xác nhận được điểm danh
                          </p>
                          <p className="mt-1">{attendanceError}</p>
                        </div>
                        <p>
                          Bấm Quét lại để xác nhận mã và quay video mới. Nếu mã
                          đã đổi, hãy quét mã QR mới ở bước 1.
                        </p>
                        <Button
                          disabled={checkingQr || loading || !!blockedReason}
                          onClick={() => void validateQr(qrInput, true)}
                        >
                          <RefreshCw aria-hidden="true" />
                          {checkingQr ? "Đang kiểm tra mã…" : "Quét lại"}
                        </Button>
                      </div>
                    )}
                    <AutoFaceCamera
                      cameraRef={webcamRef}
                      ticket={qrToken}
                      enabled={!blockedReason && canAttempt}
                      blockedReason={blockedReason}
                      submitting={loading}
                      failed={Boolean(attendanceError)}
                      onVideo={(video) => void handleAttend(video)}
                    />
                  </>
                ) : (
                  <p className="rounded-lg border border-dashed bg-slate-50 p-4 text-sm text-muted-foreground">
                    Quét hoặc xác nhận mã điểm danh trước để mở camera khuôn
                    mặt.
                  </p>
                )}
              </section>
            </div>
            <aside className="min-w-0 bg-slate-50">
              <div className="workspace-panel-heading border-b">
                <h2 className="font-display text-base font-bold">
                  Trước khi điểm danh
                </h2>
              </div>
              <div className="student-form-inset">
                <dl className="divide-y">
                  {requirements.map((entry) => (
                    <div
                      key={entry.name}
                      className="flex flex-wrap justify-between gap-2 py-3 text-xs first:pt-0"
                    >
                      <dt>{entry.name}</dt>
                      <dd
                        className={
                          entry.ready
                            ? "font-semibold text-emerald-800"
                            : "text-muted-foreground"
                        }
                      >
                        {entry.value}
                      </dd>
                    </div>
                  ))}
                </dl>
                <Button asChild variant="outline" className="mt-3 w-full">
                  <Link to="/student/face-enroll">
                    <ScanFace aria-hidden="true" />
                    Kiểm tra khuôn mặt
                  </Link>
                </Button>
                {faceReady === false && (
                  <p className="mt-3 text-xs text-amber-800">
                    Liên hệ cán bộ quản lý để bổ sung ảnh hồ sơ.
                  </p>
                )}
                {faceStatus.isError && (
                  <div
                    role="alert"
                    className="mt-3 space-y-2 text-sm text-rose-700"
                  >
                    <p>Chưa tải được hồ sơ khuôn mặt.</p>
                    <Button
                      variant="outline"
                      className="min-h-11"
                      disabled={faceStatus.isFetching}
                      onClick={() => void faceStatus.refetch()}
                    >
                      <RefreshCw aria-hidden="true" />
                      Thử tải lại hồ sơ
                    </Button>
                  </div>
                )}
              </div>
              <p className="student-form-inset border-t text-xs leading-5 text-muted-foreground">
                Ảnh điểm danh dùng để xác thực và hỗ trợ giảng viên kiểm tra kết
                quả buổi học.
              </p>
            </aside>
          </div>
        ) : (
          <div
            role="status"
            className="flex flex-col items-center gap-3 px-5 py-10 text-center"
          >
            <span
              className={`grid size-11 place-items-center rounded-lg ${completed ? "bg-emerald-50 text-emerald-800" : "bg-gold-50 text-gold-700"}`}
            >
              {completed ? (
                <CheckCircle2 aria-hidden="true" />
              ) : (
                <Clock3 aria-hidden="true" />
              )}
            </span>
            <h2 className="text-lg font-semibold">
              {completed
                ? "Đã ghi nhận điểm danh"
                : attendanceMessage(selected)}
            </h2>
            <p className="max-w-md text-sm leading-6 text-muted-foreground">
              {completed
                ? "Kết quả buổi học đã được ghi nhận trong lịch học của bạn."
                : "Bạn có thể kiểm tra lại lịch học hoặc liên hệ giảng viên phụ trách buổi học."}
            </p>
            <Button asChild variant="outline" className="mt-2">
              <Link to="/student">
                Quay lại lịch học
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}

function TicketCountdown({ expiresAt }: { expiresAt: number }) {
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)),
  );
  useEffect(() => {
    const update = () =>
      setRemaining(Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);
  return (
    <p className="mt-2 text-sm text-muted-foreground">
      Hoàn tất quét trong{" "}
      <span className="font-semibold tabular-nums">{remaining} giây</span>. Hết
      thời gian, hãy quét lại mã QR.
    </p>
  );
}

function StepTitle({ number, title }: { number: number; title: string }) {
  return (
    <h2 className="flex items-center gap-2.5 font-display text-base font-bold">
      <span className="grid size-6 shrink-0 place-items-center rounded-sm bg-brand-50 text-xs font-bold tabular-nums text-brand-800">
        {number}
      </span>
      {title}
    </h2>
  );
}

export function Component() {
  return <StudentAttendPage />;
}
