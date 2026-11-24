import { useEffect, useRef, useState } from "react";

import axiosInstance from "@/services/api/axios";
import { Camera, CheckCircle2, CircleAlert, RefreshCw, ScanFace, ShieldCheck } from "lucide-react";
import type Webcam from "react-webcam";
import { toast } from "sonner";

import { PageHeader } from "@/components/common/page-sections";
import { Button } from "@/components/ui/button";

import { StudentCamera } from "./student-camera";

type FaceStatus = { enrolled: boolean; verified?: boolean };
type VerifyResult = { verified?: boolean; passed?: boolean; confidence?: number; mock?: boolean };

export default function FaceCheckPage() {
  const webcamRef = useRef<Webcam>(null);
  const [status, setStatus] = useState<FaceStatus | null>(null);
  const [checking, setChecking] = useState(false);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);

  const loadStatus = async () => {
    setStatusLoading(true);
    setStatusError(false);
    try {
      const { data } = await axiosInstance.get("/student/face/status", { silent: true });
      setStatus((data as { data?: FaceStatus }).data ?? (data as FaceStatus));
    } catch {
      setStatus(null);
      setStatusError(true);
    } finally {
      setStatusLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    axiosInstance
      .get<FaceStatus>("/student/face/status", { silent: true, signal: controller.signal })
      .then(({ data }) => setStatus(data))
      .catch(() => {
        if (!controller.signal.aborted) setStatusError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setStatusLoading(false);
      });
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
      const { data } = await axiosInstance.post("/student/face/verify", form, {
        headers: { "Content-Type": "multipart/form-data" },
        silent: true
      });
      const payload = (data as { data?: VerifyResult }).data ?? (data as VerifyResult);
      setResult(payload);
      toast[payload.verified || payload.passed ? "success" : "error"](
        payload.verified || payload.passed ? "Khuôn mặt đã khớp hồ sơ" : "Khuôn mặt chưa khớp hồ sơ"
      );
    } catch (error: unknown) {
      toast.error((error as { message?: string }).message || "Không thể kiểm tra khuôn mặt");
    } finally {
      setChecking(false);
    }
  };

  const matched = Boolean(result?.verified || result?.passed);
  const statusTitle = statusLoading
    ? "Đang tải hồ sơ…"
    : statusError
      ? "Chưa tải được hồ sơ"
      : status?.enrolled
        ? "Đã đăng ký khuôn mặt"
        : "Chưa đăng ký khuôn mặt";
  return (
    <div className="workspace-page">
      <PageHeader
        title="Kiểm tra khuôn mặt"
        description="Đối chiếu thử với ảnh trong hồ sơ sinh viên trước khi điểm danh."
        actions={
          <Button variant="outline" onClick={() => void loadStatus()} disabled={statusLoading}>
            <RefreshCw aria-hidden="true" className={statusLoading ? "animate-spin" : ""} />
            Cập nhật trạng thái
          </Button>
        }
      />
      <div className="workspace-panel">
        <div className="workspace-columns student-form-sheet">
          <section className="min-w-0 bg-card">
            <div className="workspace-panel-heading border-b">
              <h2 className="flex items-center gap-2 font-display text-base font-bold">
                <Camera aria-hidden="true" className="size-5 text-primary" />
                Camera của bạn
              </h2>
            </div>
            <div className="student-form-inset space-y-3">
              <StudentCamera cameraRef={webcamRef} onReadyChange={setCameraReady} />
              <p className="text-sm leading-6 text-muted-foreground">
                Nhìn thẳng vào camera, đặt khuôn mặt trong khung và giữ đủ sáng.
              </p>
            </div>
            <div className="student-form-actions">
              <Button
                className="w-full sm:w-auto"
                disabled={checking || statusLoading || statusError || !cameraReady || !status?.enrolled}
                onClick={() => void verify()}
              >
                {checking ? <RefreshCw aria-hidden="true" className="animate-spin" /> : <ScanFace aria-hidden="true" />}
                {checking ? "Đang đối chiếu…" : "Đối chiếu khuôn mặt"}
              </Button>
            </div>
            {result && (
              <div
                role="status"
                className={`border-t px-5 py-4 ${matched ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}
              >
                <h3 className="font-semibold">{matched ? "Khuôn mặt khớp hồ sơ" : "Chưa xác thực được khuôn mặt"}</h3>
                <p className="mt-1 text-sm">
                  {result.confidence != null && `Độ tương đồng ${(result.confidence * 100).toFixed(1)}%. `}
                  {matched
                    ? "Bạn có thể sử dụng camera này khi điểm danh."
                    : "Kiểm tra ánh sáng, khoảng cách và thử lại."}
                </p>
              </div>
            )}
          </section>
          <aside className="min-w-0 bg-slate-50">
            <section>
              <div className="workspace-panel-heading border-b">
                <h2 className="flex items-center gap-2 font-display text-base font-bold">
                  <ScanFace aria-hidden="true" className="size-5 text-primary" />
                  Hồ sơ khuôn mặt
                </h2>
              </div>
              <div aria-live="polite" className="student-form-inset">
                <p
                  className={`flex items-center gap-2 text-sm font-semibold ${status?.enrolled ? "text-emerald-800" : "text-slate-700"}`}
                >
                  {status?.enrolled ? (
                    <CheckCircle2 aria-hidden="true" size={16} />
                  ) : (
                    <CircleAlert aria-hidden="true" size={16} />
                  )}
                  {statusTitle}
                </p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {statusLoading
                    ? "Đang kiểm tra trạng thái đăng ký."
                    : statusError
                      ? "Hãy cập nhật trạng thái để thử lại."
                      : status?.enrolled
                        ? "Hồ sơ đã sẵn sàng để đối chiếu."
                        : "Liên hệ cán bộ quản lý để bổ sung ảnh hồ sơ."}
                </p>
              </div>
            </section>
            <section className="student-form-inset border-t">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <ShieldCheck aria-hidden="true" className="size-4 text-primary" />
                Quyền riêng tư
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Ảnh thử chỉ dùng để đối chiếu tức thời. Nhà trường quản lý ảnh đăng ký. Kết quả thử độc lập với bản ghi
                điểm danh.
              </p>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
