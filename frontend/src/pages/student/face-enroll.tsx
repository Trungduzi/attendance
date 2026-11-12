import { useEffect, useRef, useState } from "react";

import axiosInstance from "@/services/api/axios";
import { Camera, CheckCircle2, CircleAlert, RefreshCw, ScanFace } from "lucide-react";
import Webcam from "react-webcam";
import { toast } from "sonner";

type FaceStatus = { enrolled: boolean; verified?: boolean };
type VerifyResult = { verified?: boolean; passed?: boolean; confidence?: number; mock?: boolean };

export default function FaceCheckPage() {
  const webcamRef = useRef<Webcam>(null);
  const [status, setStatus] = useState<FaceStatus | null>(null);
  const [checking, setChecking] = useState(false);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);

  const loadStatus = async () => {
    setStatusLoading(true);
    setStatusError(false);
    try {
      const { data } = await axiosInstance.get("/student/face/status", { silent: true });
      setStatus((data as { data?: FaceStatus }).data ?? data as FaceStatus);
    } catch { setStatus(null); setStatusError(true); }
    finally { setStatusLoading(false); }
  };

  useEffect(() => {
    const controller = new AbortController();
    axiosInstance.get<FaceStatus>("/student/face/status", { silent: true, signal: controller.signal })
      .then(({ data }) => setStatus(data))
      .catch(() => { if (!controller.signal.aborted) setStatusError(true); })
      .finally(() => { if (!controller.signal.aborted) setStatusLoading(false); });
    return () => controller.abort();
  }, []);

  const verify = async () => {
    const imageSrc = webcamRef.current?.getScreenshot();
    if (!imageSrc) return toast.error("Chưa thể lấy ảnh từ camera. Vui lòng cấp quyền camera và thử lại.");
    setChecking(true);
    setResult(null);
    try {
      const form = new FormData();
      form.append("file", await (await fetch(imageSrc)).blob(), "face-check.jpg");
      const { data } = await axiosInstance.post("/student/face/verify", form, { headers: { "Content-Type": "multipart/form-data" } });
      const payload = (data as { data?: VerifyResult }).data ?? data as VerifyResult;
      setResult(payload);
      toast[payload.verified || payload.passed ? "success" : "error"](payload.verified || payload.passed ? "Khuôn mặt đã khớp hồ sơ" : "Khuôn mặt chưa khớp hồ sơ");
    } catch (error: unknown) { toast.error((error as { message?: string }).message || "Không thể kiểm tra khuôn mặt"); }
    finally { setChecking(false); }
  };

  const matched = Boolean(result?.verified || result?.passed);
  return <div className="mx-auto max-w-5xl">
    <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-sm font-bold uppercase tracking-[0.14em] text-sky-700">Hồ sơ sinh trắc học</p><h1 className="mt-1 font-serif text-3xl font-semibold text-slate-950">Kiểm tra khuôn mặt</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Thử đối chiếu khuôn mặt với hồ sơ do nhà trường quản lý. Thao tác này không tạo bản ghi điểm danh.</p></div><button onClick={() => void loadStatus()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"><RefreshCw aria-hidden="true" className="h-4 w-4" />Cập nhật trạng thái</button></div>
    <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]"><section className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 p-3 shadow-sm"><div className="relative aspect-video overflow-hidden rounded-xl bg-slate-900"><Webcam ref={webcamRef} audio={false} mirrored screenshotFormat="image/jpeg" videoConstraints={{ facingMode: "user", width: 1280, height: 720 }} className="h-full w-full object-cover" onUserMedia={() => setCameraError(false)} onUserMediaError={() => setCameraError(true)} />{cameraError && <p role="alert" className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-white">Không mở được camera. Hãy cấp quyền camera trong trình duyệt và tải lại trang.</p>}<div className="pointer-events-none absolute inset-0 grid place-items-center"><span className="h-44 w-36 rounded-[45%] border-2 border-white/70 shadow-[0_0_0_999px_rgba(2,6,23,.22)]" /></div></div><div className="flex flex-col gap-3 px-1 pb-1 pt-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-slate-300">Đặt một khuôn mặt vào vùng khung, nhìn thẳng và đảm bảo đủ sáng.</p><button disabled={checking || statusLoading || statusError || cameraError || status?.enrolled === false} onClick={() => void verify()} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-slate-950 transition hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-50">{checking ? <RefreshCw aria-hidden="true" className="h-4 w-4 animate-spin" /> : <ScanFace aria-hidden="true" className="h-4 w-4" />}{checking ? "Đang đối chiếu..." : "Kiểm tra khuôn mặt"}</button></div></section>
      <aside className="space-y-4"><div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-start gap-3"><span className={`grid h-10 w-10 place-items-center rounded-xl ${status?.enrolled ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>{status?.enrolled ? <CheckCircle2 aria-hidden="true" className="h-5 w-5" /> : <CircleAlert aria-hidden="true" className="h-5 w-5" />}</span><div><h2 className="font-semibold text-slate-950">{statusLoading ? "Đang kiểm tra hồ sơ" : statusError ? "Chưa kiểm tra được hồ sơ" : status?.enrolled ? "Hồ sơ đã sẵn sàng" : "Chưa có hồ sơ khuôn mặt"}</h2><p className="mt-1 text-sm leading-6 text-slate-600">{statusLoading ? "Vui lòng chờ trong giây lát." : statusError ? "Không tải được thông tin. Hãy cập nhật trạng thái và thử lại." : status?.enrolled ? "Bạn có thể kiểm tra trước khi vào buổi điểm danh." : "Vui lòng liên hệ cán bộ quản lý để kiểm tra dữ liệu ảnh của bạn."}</p></div></div></div>
      {result && <div className={`rounded-2xl border p-5 ${matched ? "border-emerald-200 bg-emerald-50" : "border-rose-200 bg-rose-50"}`}><p className={`text-sm font-bold ${matched ? "text-emerald-800" : "text-rose-800"}`}>{matched ? "Khuôn mặt khớp hồ sơ" : "Chưa xác thực được khuôn mặt"}</p><p className="mt-2 text-sm leading-6 text-slate-700">{result.confidence != null ? `Độ tương đồng: ${(result.confidence * 100).toFixed(1)}%. ` : ""}{matched ? "Bạn có thể sử dụng camera này khi điểm danh." : "Kiểm tra ánh sáng, khoảng cách và thử lại. Nếu lỗi lặp lại, liên hệ quản trị viên."}</p></div>}
      <div className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex gap-3"><Camera aria-hidden="true" className="mt-0.5 h-5 w-5 text-sky-700" /><div><h2 className="font-semibold text-slate-950">Quyền riêng tư</h2><p className="mt-1 text-sm leading-6 text-slate-600">Ảnh thử được dùng để đối chiếu tức thời. Sinh viên không thể tự thay đổi hồ sơ khuôn mặt đã được nhà trường xác nhận.</p></div></div></div></aside></div>
  </div>;
}
