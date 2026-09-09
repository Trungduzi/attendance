import { useState } from "react";

import { useGeolocation } from "@/hooks/use-geolocation";
import axiosInstance from "@/services/api/axios";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function StudentAttendPage() {
  const [qrToken, setQrToken] = useState("");
  const [loading, setLoading] = useState(false);
  const { position, getPosition, loading: gpsLoading } = useGeolocation();

  const handleAttend = async () => {
    if (!qrToken.trim()) return toast.error("Vui lòng nhập QR token");
    setLoading(true);
    try {
      const payload: Record<string, unknown> = { qrToken: qrToken.trim(), deviceInfo: navigator.userAgent };
      if (position) {
        payload.lat = position.lat;
        payload.lng = position.lng;
      }
      const { data } = await axiosInstance.post("/attendance/check", payload);
      toast.success(data.message || "Điểm danh thành công");
    } catch (e: unknown) {
      toast.error((e as { message?: string })?.message || "Điểm danh thất bại");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md p-6">
      <h1 className="mb-1 text-2xl font-semibold">Điểm danh</h1>
      <p className="mb-4 text-sm text-muted-foreground">Quét QR của giáo viên (30s) + kiểm tra Enrollment - doc 5.3</p>
      <div className="grid gap-4">
        <div className="grid gap-2">
          <Label>QR Token (quét hoặc dán)</Label>
          <Input value={qrToken} onChange={(e) => setQrToken(e.target.value)} placeholder="Dán QR token..." />
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="cursor-pointer" onClick={getPosition} disabled={gpsLoading}>
            {gpsLoading
              ? "Đang lấy GPS..."
              : position
                ? `GPS: ${position.lat.toFixed(4)}, ${position.lng.toFixed(4)}`
                : "Lấy GPS"}
          </Button>
          <Button className="cursor-pointer" onClick={handleAttend} disabled={loading}>
            {loading ? "Đang điểm danh..." : "Điểm danh"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          GPS sẽ kiểm tra sau (Phase 7), hiện chỉ lưu. Face sẽ kiểm tra Phase 8.
        </p>
      </div>
    </div>
  );
}

export function Component() {
  return <StudentAttendPage />;
}
