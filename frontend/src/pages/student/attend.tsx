import { useEffect, useMemo, useRef, useState } from "react";

import { GeolocationBadge } from "@/components/common/GeolocationBadge";
import { useGeolocation } from "@/hooks/use-geolocation";
import { haversineMeters } from "@/lib/haversine";
import axiosInstance from "@/services/api/axios";
import Webcam from "react-webcam";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface RoomInfo {
  id: string;
  name: string;
  lat: number | null;
  lng: number | null;
  radiusM: number;
}

export default function StudentAttendPage() {
  const [qrToken, setQrToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [rooms, setRooms] = useState<RoomInfo[]>([]);
  const [faceReady, setFaceReady] = useState<boolean | null>(null);
  const [captured, setCaptured] = useState<string | null>(null);
  const webcamRef = useRef<Webcam>(null);
  const { position, error: gpsError, getPosition, loading: gpsLoading } = useGeolocation();

  useEffect(() => {
    axiosInstance
      .get("/rooms")
      .then((res) => {
        const data = (res.data as { data?: RoomInfo[] })?.data ?? (res.data as RoomInfo[]);
        if (Array.isArray(data)) setRooms(data);
      })
      .catch(() => {});
    axiosInstance
      .get("/student/face/status")
      .then((res) => {
        const d = (res.data as { data?: { enrolled?: boolean } })?.data ?? (res.data as { enrolled?: boolean });
        setFaceReady(!!d?.enrolled);
      })
      .catch(() => setFaceReady(null));
  }, []);

  useEffect(() => {
    getPosition();
  }, [getPosition]);

  const nearestRoom = useMemo(() => {
    if (!position || rooms.length === 0) return null;
    let best: { room: RoomInfo; distance: number } | null = null;
    for (const r of rooms) {
      if (r.lat == null || r.lng == null) continue;
      const d = haversineMeters(position.lat, position.lng, r.lat, r.lng);
      if (!best || d < best.distance) best = { room: r, distance: d };
    }
    return best;
  }, [position, rooms]);

  const inside = nearestRoom ? nearestRoom.distance <= nearestRoom.room.radiusM : null;

  const handleCapture = () => {
    const src = webcamRef.current?.getScreenshot();
    if (!src) return toast.error("Không lấy được ảnh từ camera");
    setCaptured(src);
    toast.success("Đã chụp ảnh khuôn mặt");
  };

  const handleAttend = async () => {
    if (!qrToken.trim()) return toast.error("Vui lòng nhập QR token");
    if (!position) return toast.error("Vui lòng bật GPS và cho phép truy cập vị trí trước khi điểm danh");
    if (position.isMock) return toast.error("Phát hiện vị trí giả mạo, không thể điểm danh");
    if (nearestRoom && !inside) {
      return toast.error(`Bạn ở ngoài khu vực cho phép (cách ${nearestRoom.distance.toFixed(0)}m, cho phép ${nearestRoom.room.radiusM}m tại ${nearestRoom.room.name})`);
    }
    if (faceReady === false) return toast.error("Chưa đăng ký khuôn mặt, vui lòng vào Đăng ký khuôn mặt trước");
    // if face enrolled but no captured image, still allow? spec requires face, so warn
    let imageBase64 = captured;
    if (!imageBase64) {
      const src = webcamRef.current?.getScreenshot();
      if (src) imageBase64 = src;
    }
    if (faceReady && !imageBase64) return toast.error("Vui lòng chụp ảnh khuôn mặt để xác thực (liveness)");

    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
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
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string; msg?: string } }; message?: string };
      const msg = err?.response?.data?.message || err?.response?.data?.msg || err?.message || "Điểm danh thất bại";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl p-6">
      <h1 className="mb-1 text-2xl font-semibold">Điểm danh</h1>
      <p className="mb-4 text-sm text-muted-foreground">QR (30s) → GPS geofencing → Liveness → Face (cosine &gt;0.45) - doc 5.4</p>
      {faceReady === false && <p className="mb-3 rounded bg-amber-50 p-3 text-sm text-amber-700">Chưa đăng ký khuôn mặt - <a href="/student/face-enroll" className="underline">Đăng ký ngay</a> để điểm danh có Face.</p>}
      {faceReady === true && <p className="mb-3 rounded bg-green-50 p-2 text-xs text-green-700">Đã đăng ký khuôn mặt - sẵn sàng điểm danh có xác thực</p>}
      <div className="grid gap-4">
        <div className="grid gap-2">
          <Label>QR Token (quét hoặc dán)</Label>
          <Input value={qrToken} onChange={(e) => setQrToken(e.target.value)} placeholder="Dán QR token..." />
        </div>

        <div className="grid gap-2">
          <Label>GPS</Label>
          <GeolocationBadge lat={position?.lat ?? null} lng={position?.lng ?? null} accuracy={position?.accuracy ?? null} roomLat={nearestRoom?.room.lat ?? null} roomLng={nearestRoom?.room.lng ?? null} radiusM={nearestRoom?.room.radiusM ?? null} isMock={position?.isMock} />
          {gpsError && <p className="text-xs text-destructive">{gpsError}</p>}
          {nearestRoom && <p className="text-xs text-muted-foreground">Phòng gần nhất: {nearestRoom.room.name} - cách {nearestRoom.distance.toFixed(0)}m</p>}
          <Button variant="outline" className="cursor-pointer" onClick={getPosition} disabled={gpsLoading}>
            {gpsLoading ? "Đang lấy GPS..." : position ? `Làm mới GPS: ${position.lat.toFixed(4)}, ${position.lng.toFixed(4)}` : "Lấy GPS"}
          </Button>
        </div>

        <div className="grid gap-2">
          <Label>Khuôn mặt & Liveness</Label>
          <p className="text-xs text-muted-foreground">Nhìn thẳng, đủ sáng, chớp mắt / xoay nhẹ đầu để qua liveness. Hệ thống sẽ verify cosine &gt;0.45.</p>
          <div className="overflow-hidden rounded-lg border bg-black">
            <Webcam ref={webcamRef} screenshotFormat="image/jpeg" className="w-full" videoConstraints={{ facingMode: "user" }} mirrored />
          </div>
          {captured && <img src={captured} alt="captured" className="h-24 rounded border object-cover" />}
          <div className="flex gap-2">
            <Button variant="outline" className="cursor-pointer" onClick={handleCapture}>Chụp ảnh</Button>
            {captured && <Button variant="ghost" className="cursor-pointer" onClick={() => setCaptured(null)}>Chụp lại</Button>}
          </div>
        </div>

        <Button className="cursor-pointer" onClick={handleAttend} disabled={loading || !position || !!position?.isMock}>
          {loading ? "Đang điểm danh..." : "Điểm danh (QR+GPS+Face)"}
        </Button>
        {inside === false && <p className="text-xs text-destructive">Bạn đang ngoài bán kính cho phép, di chuyển vào khu vực phòng học.</p>}
      </div>
    </div>
  );
}

export function Component() {
  return <StudentAttendPage />;
}
