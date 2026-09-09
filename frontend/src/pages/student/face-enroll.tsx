import { useRef, useState } from "react";

import axiosInstance from "@/services/api/axios";
import Webcam from "react-webcam";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export default function FaceEnrollPage() {
  const webcamRef = useRef<Webcam>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const captureAndEnroll = async () => {
    const imageSrc = webcamRef.current?.getScreenshot();
    if (!imageSrc) return toast.error("Không lấy được ảnh từ camera");
    setLoading(true);
    try {
      const blob = await (await fetch(imageSrc)).blob();
      const form = new FormData();
      form.append("file", blob, "face.jpg");
      const { data } = await axiosInstance.post("/student/face/enroll", form, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      setResult(
        `Đăng ký thành công: ${data.verified ? "Đã xác thực" : "Chưa"} - Embedding ${data.embeddingSize} - ${data.mock ? "mock" : "real"}`
      );
      toast.success(data.message || "Đăng ký khuôn mặt thành công");
    } catch (e: unknown) {
      toast.error((e as { message?: string })?.message || "Đăng ký thất bại");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    const imageSrc = webcamRef.current?.getScreenshot();
    if (!imageSrc) return toast.error("Không lấy được ảnh");
    setLoading(true);
    try {
      const blob = await (await fetch(imageSrc)).blob();
      const form = new FormData();
      form.append("file", blob, "face.jpg");
      const { data } = await axiosInstance.post("/student/face/verify", form, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      toast.success(
        `Verify: ${data.verified ? "Khớp" : "Không khớp"} - Confidence ${(data.confidence * 100).toFixed(1)}%`
      );
    } catch (e: unknown) {
      toast.error((e as { message?: string })?.message || "Verify thất bại");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl p-6">
      <h1 className="mb-1 text-2xl font-semibold">Đăng ký khuôn mặt</h1>
      <p className="mb-4 text-sm text-muted-foreground">
        Chụp 1 ảnh rõ mặt, hệ thống tạo embedding 512 chiều (InsightFace buffalo_l, mock cho 10 concurrent nếu chưa có
        model).
      </p>
      <div className="overflow-hidden rounded-lg border">
        <Webcam
          ref={webcamRef}
          screenshotFormat="image/jpeg"
          className="w-full"
          videoConstraints={{ facingMode: "user" }}
        />
      </div>
      <div className="mt-4 flex gap-2">
        <Button className="cursor-pointer" onClick={captureAndEnroll} disabled={loading}>
          {loading ? "Đang xử lý..." : "Chụp & Đăng ký"}
        </Button>
        <Button variant="outline" className="cursor-pointer" onClick={handleVerify} disabled={loading}>
          Verify thử
        </Button>
      </div>
      {result && <p className="mt-3 text-sm text-green-600">{result}</p>}
      <p className="mt-4 text-xs text-muted-foreground">
        BE: POST /api/student/face/enroll + /verify - AI: http://localhost:8001 (mock nếu chưa load model).
      </p>
    </div>
  );
}

export function Component() {
  return <FaceEnrollPage />;
}
