import { useEffect, useRef, useState } from "react";

import { useGeolocation } from "@/hooks/use-geolocation";
import { haversineMeters } from "@/lib/haversine";
import axiosInstance from "@/services/api/axios";
import { useCurrentUserStore } from "@/store/current-user.store";
import Webcam from "react-webcam";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link, useSearchParams } from "react-router-dom";
import { attendanceMessage, displayDate, todayInVietnam, useStudentSchedules } from "./student-data";
import { Camera, CheckCircle2, CircleAlert, LocateFixed, QrCode, RefreshCw, ScanFace, ShieldCheck } from "lucide-react";

interface RetryRequest { sessionId: string; scheduleId: string; date: string; startTiet: number; endTiet: number; classCode: string; courseName: string | null; reason: string | null; canSubmit: boolean }

export default function StudentAttendPage() {
  const [params] = useSearchParams();
  const scheduleId = params.get("scheduleId") || "";
  return <AttendanceForSchedule key={scheduleId} scheduleId={scheduleId} />;
}

function AttendanceForSchedule({ scheduleId }: { scheduleId: string }) {
  const queryClient = useQueryClient();
  const schedules = useStudentSchedules();
  const selected = schedules.data?.find((item) => item.id === scheduleId);
  const today = todayInVietnam();
  const canAttempt = !!selected && selected.date === today && selected.attendanceAllowed && selected.attendanceStatus !== "PRESENT" && selected.attendanceStatus !== "LATE" && !(selected.attendanceStatus === "ABSENT" && selected.manualOverride);
  const userId = useCurrentUserStore((state) => state.user?.id);
  const retries = useQuery({
    queryKey: ["student", userId, "attendance-retries"],
    queryFn: async ({ signal }) => (await axiosInstance.get<RetryRequest[]>("/student/attendance/retry-requests", { signal, silent: true })).data,
    refetchInterval: 15000,
    retry: false
  });
  const [qrToken, setQrToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [faceReady, setFaceReady] = useState<boolean | null>(null);
  const [captured, setCaptured] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState(false);
  const [success, setSuccess] = useState(false);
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

  const distance = position && selected?.roomLat != null && selected.roomLng != null
    ? haversineMeters(position.lat, position.lng, selected.roomLat, selected.roomLng) : null;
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
      return toast.error(`Bạn ở ngoài khu vực cho phép (cách ${distance.toFixed(0)}m, cho phép ${radius}m tại ${selected?.roomName || "phòng học"})`);
    }
    if (faceReady !== true) return toast.error(faceReady === false ? "Chưa có hồ sơ khuôn mặt. Vui lòng liên hệ quản trị viên." : "Chưa kiểm tra được hồ sơ khuôn mặt. Vui lòng thử lại.");
    // if face enrolled but no captured image, still allow? spec requires face, so warn
    let imageBase64 = captured;
    if (!imageBase64) {
      const src = webcamRef.current?.getScreenshot();
      if (src) imageBase64 = src;
    }
    if (faceReady && !imageBase64) return toast.error("Vui lòng chụp ảnh khuôn mặt để xác thực (liveness)");

    setLoading(true);
    setSuccess(false);
    try {
      const payload: Record<string, unknown> = {
        scheduleId,
        qrToken: qrToken.trim(),
        lat: position.lat,
        lng: position.lng,
        isMockLocation: position.isMock ?? false,
        deviceInfo: navigator.userAgent,
        imageBase64: imageBase64 ?? undefined,
      };
      const { data } = await axiosInstance.post("/attendance/check", payload);
      const msg = (data as { message?: string; data?: { distanceM?: number; faceConfidence?: number } })?.message || "Điểm danh thành công";
      const d = (data as { data?: { distanceM?: number; faceConfidence?: number } })?.data;
      const suffix = (d as { faceConfidence?: number })?.faceConfidence != null ? ` (face ${((d as { faceConfidence?: number }).faceConfidence! * 100).toFixed(1)}%)` : d?.distanceM != null ? ` (cách ${Number(d.distanceM).toFixed(0)}m)` : "";
      toast.success(msg + suffix);
      setCaptured(null);
      setSuccess(true);
      void queryClient.invalidateQueries({ queryKey: ["student", userId, "attendance-retries"] });
      void queryClient.invalidateQueries({ queryKey: ["student", userId, "schedules"] });
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string; msg?: string } }; message?: string };
      const msg = err?.response?.data?.message || err?.response?.data?.msg || err?.message || "Điểm danh thất bại";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  if (!scheduleId) return <div className="mx-auto max-w-3xl space-y-5"><h1 className="font-serif text-3xl font-semibold">Chọn buổi học để điểm danh</h1><p className="text-sm text-slate-600">Vào lịch học, chọn đúng ngày và lớp trước khi nhập mã điểm danh.</p><Button asChild className="min-h-11"><Link to="/student">Xem lịch học</Link></Button></div>;
  if (schedules.isPending) return <p role="status" className="p-6 text-sm text-slate-600">Đang tải thông tin buổi học…</p>;
  if (schedules.isError) return <div role="alert" className="space-y-4"><p className="text-sm text-rose-700">Không tải được lịch học. Vui lòng thử lại.</p><Button variant="outline" onClick={() => void schedules.refetch()}>Thử lại</Button></div>;
  if (!selected) return <div role="alert" className="space-y-4"><p className="text-sm text-rose-700">Không tìm thấy buổi học trong lịch của bạn.</p><Button asChild variant="outline"><Link to="/student">Quay lại lịch học</Link></Button></div>;
  return <div className="mx-auto max-w-6xl space-y-6">
    <header><p className="text-xs font-bold uppercase tracking-[.14em] text-sky-700">Không gian sinh viên</p><h1 className="mt-1 font-serif text-3xl font-semibold">Điểm danh buổi học</h1><p className="mt-2 text-sm text-slate-600">Chuẩn bị mã điểm danh, vị trí và ảnh khuôn mặt để hoàn tất.</p></header>
    <section className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-sky-700">Buổi học đã chọn</p><h2 className="mt-1 text-lg font-bold">{selected.courseName || selected.courseCode || "Buổi học"}</h2><p className="mt-1 text-sm text-slate-600">{selected.classCode} · Tiết {selected.startTiet}–{selected.endTiet} · {selected.roomName || "Chưa có phòng"}</p><p className="mt-1 text-sm capitalize text-slate-600">{displayDate(selected.date)}{selected.startTime && selected.endTime ? ` · ${selected.startTime.slice(0,5)}–${selected.endTime.slice(0,5)}` : ""}</p><p className="mt-2 text-sm font-semibold text-sky-800">{attendanceMessage(selected)}</p></div><Button asChild variant="outline" className="min-h-11"><Link to="/student">Chọn buổi khác</Link></Button></div>{!canAttempt && !success && <p className="mt-3 text-sm text-amber-800">{selected.date !== today ? "Chỉ có thể điểm danh vào ngày diễn ra buổi học." : "Không thể điểm danh lúc này. Hãy kiểm tra trạng thái hoặc liên hệ giảng viên."}</p>}</section>
    {retries.isError && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">Không tải được yêu cầu điểm danh lại. <button className="font-semibold underline" onClick={() => void retries.refetch()}>Thử lại</button></div>}
    {retries.data?.filter((request) => request.scheduleId === scheduleId).map((request) => <section key={request.sessionId} className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950"><div className="flex items-start gap-3"><CircleAlert aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" /><div><h2 className="font-bold">Giảng viên yêu cầu điểm danh lại</h2><p className="mt-1">{request.courseName || "Buổi học"} · {request.classCode} · {request.date} · Tiết {request.startTiet}–{request.endTiet}</p>{request.reason && <p className="mt-1">Lý do: {request.reason}</p>}<p className="mt-2">{request.canSubmit ? "Dùng mã QR hiện tại và chụp ảnh khuôn mặt mới để gửi lại." : "Phiên chưa mở hoặc đã hết thời gian. Vui lòng liên hệ giảng viên."}</p></div></div></section>)}
    {success && <div role="status" className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"><CheckCircle2 aria-hidden="true" className="h-5 w-5 shrink-0" /><span>Điểm danh thành công. Kết quả đã được gửi đến giảng viên.</span></div>}
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.75fr)]">
      <div className="min-w-0 space-y-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-100 text-sky-800"><QrCode aria-hidden="true" className="h-5 w-5" /></span><div><p className="text-xs font-bold uppercase tracking-wide text-sky-700">Bước 1</p><h2 className="font-bold">Nhập mã điểm danh</h2><p className="mt-1 text-sm text-slate-600">Dán mã do giảng viên cung cấp. Mã được thay mới thường xuyên.</p></div></div>
          <label htmlFor="attendance-code" className="mt-5 block text-sm font-semibold text-slate-800">Mã điểm danh</label>
          <Input id="attendance-code" value={qrToken} onChange={(e) => setQrToken(e.target.value)} placeholder="Dán mã điểm danh vào đây" className="mt-2 min-h-11" autoComplete="off" />
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-100 text-sky-800"><LocateFixed aria-hidden="true" className="h-5 w-5" /></span><div><p className="text-xs font-bold uppercase tracking-wide text-sky-700">Bước 2</p><h2 className="font-bold">Chia sẻ vị trí</h2><p className="mt-1 text-sm text-slate-600">Cho phép trình duyệt truy cập vị trí khi bạn đang ở gần phòng học.</p></div></div>
          <div className="mt-5 rounded-xl bg-slate-50 p-4"><p className={`flex items-center gap-2 text-sm font-semibold ${position && !position.isMock ? "text-emerald-800" : "text-slate-700"}`}>{position && !position.isMock ? <CheckCircle2 aria-hidden="true" className="h-4 w-4" /> : <CircleAlert aria-hidden="true" className="h-4 w-4" />}{gpsLoading ? "Đang lấy vị trí…" : position?.isMock ? "Không thể sử dụng vị trí này" : position ? "Đã lấy vị trí" : "Chưa có vị trí"}</p>{position?.accuracy != null && <p className="mt-1 text-xs text-slate-600">Độ chính xác khoảng ±{position.accuracy.toFixed(0)} m.</p>}{distance != null && <p className="mt-2 text-sm text-slate-600">Phòng {selected.roomName || "học"} · cách khoảng {distance.toFixed(0)} m</p>}{gpsError && <p role="alert" className="mt-2 text-sm text-rose-700">{gpsError}</p>}{inside === false && <p className="mt-2 text-sm text-rose-700">Bạn đang ngoài khu vực cho phép. Hãy đến gần phòng học và thử lại.</p>}</div>
          <Button variant="outline" className="mt-4 min-h-11" onClick={getPosition} disabled={gpsLoading}><RefreshCw aria-hidden="true" />{gpsLoading ? "Đang lấy vị trí…" : position ? "Lấy lại vị trí" : "Lấy vị trí"}</Button>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-100 text-sky-800"><Camera aria-hidden="true" className="h-5 w-5" /></span><div><p className="text-xs font-bold uppercase tracking-wide text-sky-700">Bước 3</p><h2 className="font-bold">Chụp ảnh khuôn mặt</h2><p className="mt-1 text-sm text-slate-600">Nhìn thẳng vào camera, giữ khuôn mặt rõ và đủ sáng.</p></div></div>
          <div className="relative mt-5 aspect-video overflow-hidden rounded-xl bg-slate-950"><Webcam ref={webcamRef} audio={false} screenshotFormat="image/jpeg" className={`h-full w-full object-cover ${captured ? "hidden" : ""}`} videoConstraints={{ facingMode: "user" }} mirrored onUserMedia={() => setCameraError(false)} onUserMediaError={() => setCameraError(true)} />{captured && <img src={captured} alt="Ảnh khuôn mặt vừa chụp" className="h-full w-full object-contain" />}{cameraError && !captured && <p role="alert" className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-white">Không mở được camera. Hãy cấp quyền camera trong trình duyệt và tải lại trang.</p>}</div>
          <div className="mt-4 flex flex-wrap items-center gap-3"><Button variant="outline" className="min-h-11" onClick={handleCapture} disabled={cameraError}><Camera aria-hidden="true" />{captured ? "Chụp ảnh khác" : "Chụp ảnh"}</Button>{captured && <><Button variant="ghost" className="min-h-11" onClick={() => setCaptured(null)}>Chụp lại</Button><span className="text-sm font-semibold text-emerald-700">Đã chụp ảnh</span></>}</div>
        </section>
        <Button className="min-h-12 w-full text-base" onClick={() => void handleAttend()} disabled={loading || !canAttempt || !position || !!position?.isMock}>{loading ? "Đang gửi điểm danh…" : "Xác nhận điểm danh"}</Button>
      </div>
      <aside className="space-y-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-bold">Trước khi điểm danh</h2><p className="mt-1 text-sm text-slate-600">Kiểm tra các điều kiện cần thiết bên dưới.</p><ul className="mt-4 space-y-3 text-sm"><li className="flex items-center justify-between gap-3"><span className="text-slate-700">Mã điểm danh</span><span className={qrToken.trim() ? "font-semibold text-emerald-700" : "text-slate-500"}>{qrToken.trim() ? "Đã nhập" : "Chưa nhập"}</span></li><li className="flex items-center justify-between gap-3"><span className="text-slate-700">Vị trí</span><span className={position && !position.isMock ? "font-semibold text-emerald-700" : "text-slate-500"}>{position && !position.isMock ? "Đã lấy" : "Chưa sẵn sàng"}</span></li><li className="flex items-center justify-between gap-3"><span className="text-slate-700">Hồ sơ khuôn mặt</span><span className={faceReady ? "font-semibold text-emerald-700" : "text-slate-500"}>{faceReady === true ? "Đã đăng ký" : faceReady === false ? "Chưa đăng ký" : "Chưa kiểm tra được"}</span></li></ul><Button asChild variant="outline" className="mt-5 min-h-11 w-full"><Link to="/student/face-enroll"><ScanFace aria-hidden="true" />Kiểm tra khuôn mặt</Link></Button>{faceReady === false && <p className="mt-3 text-xs text-amber-800">Liên hệ quản trị viên để bổ sung hồ sơ khuôn mặt.</p>}</section>
        <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><div className="flex items-start gap-3"><ShieldCheck aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" /><div><h2 className="font-semibold">Ảnh điểm danh</h2><p className="mt-1 text-sm leading-6 text-slate-600">Ảnh bạn gửi được dùng để xác thực và hỗ trợ giảng viên kiểm tra kết quả của buổi học.</p></div></div></section>
      </aside>
    </div>
  </div>;
}
export function Component() { return <StudentAttendPage />; }
