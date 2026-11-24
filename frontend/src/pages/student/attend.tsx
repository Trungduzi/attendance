import { useEffect, useRef, useState } from "react";

import { useGeolocation } from "@/hooks/use-geolocation";
import { haversineMeters } from "@/lib/haversine";
import axiosInstance from "@/services/api/axios";
import { useCurrentUserStore } from "@/store/current-user.store";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarDays,
  Camera,
  CheckCircle2,
  CircleAlert,
  Clock3,
  MapPin,
  RefreshCw,
  ScanFace,
  ShieldCheck
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import type Webcam from "react-webcam";
import { toast } from "sonner";

import { PageHeader } from "@/components/common/page-sections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { StudentCamera } from "./student-camera";
import type { StudentSchedule } from "./student-data";
import { attendanceMessage, canAttend, displayDate, todayInVietnam, useStudentSchedules } from "./student-data";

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
  status: "PRESENT" | "LATE";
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
  const retries = useQuery({
    queryKey: ["student", userId, "attendance-retries"],
    queryFn: async ({ signal }) =>
      (await axiosInstance.get<RetryRequest[]>("/student/attendance/retry-requests", { signal, silent: true })).data,
    refetchInterval: 15000,
    retry: false
  });
  const [qrToken, setQrToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [faceReady, setFaceReady] = useState<boolean | null>(null);
  const [captured, setCaptured] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const webcamRef = useRef<Webcam>(null);
  const { position, error: gpsError, getPosition, loading: gpsLoading } = useGeolocation();

  useEffect(() => {
    axiosInstance
      .get("/student/face/status")
      .then((res) => {
        const d = (res.data as { data?: { enrolled?: boolean } })?.data ?? (res.data as { enrolled?: boolean });
        setFaceReady(!!d?.enrolled);
      })
      .catch(() => setFaceReady(null));
  }, []);

  useEffect(() => {
    if (scheduleId && canAttempt) getPosition();
  }, [getPosition, scheduleId, canAttempt]);

  const distance =
    position && selected?.roomLat != null && selected.roomLng != null
      ? haversineMeters(position.lat, position.lng, selected.roomLat, selected.roomLng)
      : null;
  const radius = selected?.roomRadiusM == null ? 100 : Math.max(10, Math.min(1000, selected.roomRadiusM));
  const inside = distance == null ? null : distance <= radius;

  const handleCapture = () => {
    const src = webcamRef.current?.getScreenshot();
    if (!src) return toast.error("Không lấy được ảnh từ camera");
    setCaptured(src);
    toast.success("Đã chụp ảnh khuôn mặt");
  };

  const handleAttend = async () => {
    if (!canAttempt) return toast.error("Buổi học này chưa mở điểm danh hoặc bạn đã hoàn thành.");
    if (!qrToken.trim()) return toast.error("Vui lòng nhập mã điểm danh");
    if (!position) return toast.error("Vui lòng bật GPS và cho phép truy cập vị trí trước khi điểm danh");
    if (position.isMock) return toast.error("Phát hiện vị trí giả mạo, không thể điểm danh");
    if (distance != null && inside === false) {
      return toast.error(
        `Bạn ở ngoài khu vực cho phép (cách ${distance.toFixed(0)}m, cho phép ${radius}m tại ${selected?.roomName || "phòng học"})`
      );
    }
    if (faceReady !== true)
      return toast.error(
        faceReady === false
          ? "Chưa có hồ sơ khuôn mặt. Vui lòng liên hệ quản trị viên."
          : "Chưa kiểm tra được hồ sơ khuôn mặt. Vui lòng thử lại."
      );
    let imageBase64 = captured;
    if (!imageBase64) {
      const src = webcamRef.current?.getScreenshot();
      if (src) imageBase64 = src;
    }
    if (!imageBase64) return toast.error("Vui lòng chụp ảnh khuôn mặt để xác thực.");

    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        scheduleId,
        qrToken: qrToken.trim(),
        lat: position.lat,
        lng: position.lng,
        isMockLocation: position.isMock ?? false,
        deviceInfo: navigator.userAgent,
        imageBase64: imageBase64 ?? undefined
      };
      const { data } = await axiosInstance.post<AttendanceResult>("/attendance/check", payload, { silent: true });
      const suffix =
        data.faceConfidence != null
          ? ` (độ khớp ${(data.faceConfidence * 100).toFixed(1)}%)`
          : data.distanceM != null
            ? ` (cách ${data.distanceM.toFixed(0)} m)`
            : "";
      toast.success((data.message || "Điểm danh thành công") + suffix);
      const scheduleKey = ["student", userId, "schedules"];
      queryClient.setQueryData<StudentSchedule[]>(scheduleKey, (items) =>
        items?.map((item) =>
          item.id === scheduleId && item.sessionId === data.sessionId
            ? { ...item, attendanceStatus: data.status, manualOverride: false }
            : item
        )
      );
      setQrToken("");
      setCaptured(null);
      setCameraReady(false);
      void queryClient.invalidateQueries({ queryKey: ["student", userId, "attendance-retries"] });
      void queryClient.invalidateQueries({ queryKey: scheduleKey });
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string; msg?: string } }; message?: string };
      const msg = err?.response?.data?.message || err?.response?.data?.msg || err?.message || "Điểm danh thất bại";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  if (schedules.isPending)
    return (
      <p role="status" className="workspace-panel p-6 text-sm text-muted-foreground">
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
          Number(canAttend(b)) - Number(canAttend(a)) || a.date.localeCompare(b.date) || a.startTiet - b.startTiet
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
              <CalendarDays aria-hidden="true" className="size-5 text-primary" />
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
                      <span className="sr-only">{displayDate(item.date)}. </span>
                      <p className="font-semibold">{item.courseName || item.courseCode || item.classCode}</p>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">
                        {item.classCode} · Tiết {item.startTiet}–{item.endTiet} · {item.roomName || "Chưa có phòng"}
                      </p>
                      <p
                        className={`mt-1 text-xs font-semibold ${canAttend(item) ? "text-emerald-800" : "text-slate-600"}`}
                      >
                        {attendanceMessage(item)}
                      </p>
                    </div>
                    <ArrowRight aria-hidden="true" size={17} className="shrink-0 text-primary" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="grid justify-items-center gap-3 px-5 py-12 text-center">
              <CalendarDays aria-hidden="true" className="size-7 text-primary" />
              <h3 className="font-semibold">Chưa có buổi học để điểm danh</h3>
              <p className="text-sm text-muted-foreground">Mở lịch học để xem các buổi sắp tới.</p>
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
  const completed = selected.attendanceStatus === "PRESENT" || selected.attendanceStatus === "LATE";
  const showForm = canAttempt;
  const requirements = [
    { name: "Mã điểm danh", value: qrToken.trim() ? "Đã nhập" : "Chưa nhập", ready: Boolean(qrToken.trim()) },
    {
      name: "Vị trí",
      value: gpsLoading
        ? "Đang định vị"
        : inside === false
          ? "Ngoài phạm vi"
          : position && !position.isMock
            ? "Đã lấy"
            : "Chưa sẵn sàng",
      ready: !!position && !position.isMock && inside !== false
    },
    {
      name: "Hồ sơ khuôn mặt",
      value: faceReady === true ? "Đã đăng ký" : faceReady === false ? "Chưa đăng ký" : "Chưa xác định",
      ready: faceReady === true
    }
  ];

  return (
    <div className="workspace-page">
      <PageHeader
        title="Điểm danh buổi học"
        description={
          showForm
            ? "Nhập mã của giảng viên và xác thực tại phòng học."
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
              <p className="text-xs font-semibold text-muted-foreground">{selected.classCode}</p>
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
          <div role="alert" className="student-form-inset border-b border-rose-200 bg-rose-50 text-sm text-rose-800">
            Không tải được yêu cầu điểm danh lại.{" "}
            <button className="font-semibold underline" onClick={() => void retries.refetch()}>
              Thử lại
            </button>
          </div>
        )}
        {retries.data
          ?.filter((request) => request.scheduleId === scheduleId)
          .map((request) => (
            <section
              key={request.sessionId}
              className="student-form-inset flex items-start gap-3 border-b border-amber-200 bg-amber-50 text-sm text-amber-950"
            >
              <CircleAlert aria-hidden="true" className="size-5 shrink-0" />
              <div>
                <h2 className="font-semibold">Giảng viên yêu cầu điểm danh lại</h2>
                {request.reason && <p className="mt-1">Lý do: {request.reason}</p>}
                <p className="mt-1">
                  {request.canSubmit
                    ? "Dùng mã hiện tại và chụp ảnh khuôn mặt mới để gửi lại."
                    : "Phiên chưa mở hoặc đã hết thời gian. Vui lòng liên hệ giảng viên."}
                </p>
              </div>
            </section>
          ))}
        {showForm ? (
          <div className="workspace-columns student-form-sheet">
            <div className="min-w-0 divide-y bg-card">
              <section className="student-form-inset">
                <StepTitle number={1} title="Nhập mã điểm danh" />
                <label htmlFor="attendance-code" className="mt-3 mb-2 block text-sm font-medium">
                  Mã do giảng viên cung cấp
                </label>
                <Input
                  id="attendance-code"
                  value={qrToken}
                  onChange={(event) => setQrToken(event.target.value)}
                  autoComplete="off"
                  placeholder="Dán mã điểm danh vào đây"
                />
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
                        Cách {selected.roomName || "phòng học"} khoảng {distance.toFixed(0)} m.
                      </p>
                    )}
                  </div>
                  <Button variant="outline" size="sm" onClick={getPosition} disabled={gpsLoading}>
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
                    Bạn đang ngoài phạm vi {radius} m. Hãy đến gần phòng học và thử lại.
                  </p>
                )}
              </section>
              <section className="student-form-inset">
                <StepTitle number={3} title="Chụp ảnh khuôn mặt" />
                <p className="mb-4 mt-3 text-sm leading-6 text-muted-foreground">
                  Nhìn thẳng vào camera và giữ khuôn mặt trong khung.
                </p>
                <StudentCamera cameraRef={webcamRef} captured={captured} onReadyChange={setCameraReady} />
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Button
                    variant="outline"
                    onClick={captured ? () => setCaptured(null) : handleCapture}
                    disabled={!captured && !cameraReady}
                  >
                    <Camera aria-hidden="true" />
                    {captured ? "Chụp lại" : "Chụp ảnh"}
                  </Button>
                  {captured && (
                    <span role="status" className="flex items-center gap-2 text-sm text-emerald-800">
                      <CheckCircle2 aria-hidden="true" size={16} />
                      Đã chụp ảnh
                    </span>
                  )}
                </div>
              </section>
              <div className="student-form-actions">
                <Button
                  className="w-full sm:w-auto"
                  onClick={() => void handleAttend()}
                  disabled={loading || !position || !!position.isMock}
                >
                  <ShieldCheck aria-hidden="true" />
                  {loading ? "Đang gửi điểm danh…" : "Xác nhận điểm danh"}
                </Button>
              </div>
            </div>
            <aside className="min-w-0 bg-slate-50">
              <div className="workspace-panel-heading border-b">
                <h2 className="font-display text-base font-bold">Trước khi điểm danh</h2>
              </div>
              <div className="student-form-inset">
                <dl className="divide-y">
                  {requirements.map((entry) => (
                    <div key={entry.name} className="flex flex-wrap justify-between gap-2 py-3 text-xs first:pt-0">
                      <dt>{entry.name}</dt>
                      <dd className={entry.ready ? "font-semibold text-emerald-800" : "text-muted-foreground"}>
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
                  <p className="mt-3 text-xs text-amber-800">Liên hệ cán bộ quản lý để bổ sung ảnh hồ sơ.</p>
                )}
              </div>
              <p className="student-form-inset border-t text-xs leading-5 text-muted-foreground">
                Ảnh điểm danh dùng để xác thực và hỗ trợ giảng viên kiểm tra kết quả buổi học.
              </p>
            </aside>
          </div>
        ) : (
          <div role="status" className="flex flex-col items-center gap-3 px-5 py-10 text-center">
            <span
              className={`grid size-11 place-items-center rounded-lg ${completed ? "bg-emerald-50 text-emerald-800" : "bg-gold-50 text-gold-700"}`}
            >
              {completed ? <CheckCircle2 aria-hidden="true" /> : <Clock3 aria-hidden="true" />}
            </span>
            <h2 className="text-lg font-semibold">
              {completed ? "Đã ghi nhận điểm danh" : attendanceMessage(selected)}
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
