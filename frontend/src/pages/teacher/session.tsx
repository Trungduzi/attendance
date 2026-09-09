import { useEffect, useState } from "react";

import axiosInstance from "@/services/api/axios";
import { QRCodeSVG } from "qrcode.react";
import { useParams } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export default function TeacherSessionPage() {
  const { id } = useParams<{ id: string }>();
  const [session, setSession] = useState<{ sessionId: string; qrToken: string; expiresAt: string } | null>(null);
  const [records, setRecords] = useState<Array<{ studentId: string; status: string }>>([]);
  const [timeLeft, setTimeLeft] = useState(30);

  const load = async () => {
    if (!id) return;
    try {
      const { data } = await axiosInstance.get(`/teacher/sessions/${id}`);
      // data is unwrap from ApiResponse: {session, records, presentCount}
      const s = data.session || data;
      if (s.qrToken)
        setSession({
          sessionId: s.id || s.sessionId,
          qrToken: s.qrTokenHash || s.qrToken,
          expiresAt: s.qrExpiresAt || s.expiresAt
        });
      if (data.records) setRecords(data.records);
    } catch {
      // fallback: try refresh-qr to get token
    }
  };

  const createSession = async () => {
    // cần scheduleId - lấy từ lịch đầu tiên nếu không có id
    toast.info("Tạo phiên - cần chọn lịch học trước");
  };

  const refreshQr = async () => {
    if (!id) return;
    try {
      const { data } = await axiosInstance.post(`/teacher/sessions/${id}/refresh-qr`);
      setSession({ sessionId: id, qrToken: data.qrToken, expiresAt: data.expiresAt });
      setTimeLeft(30);
      toast.success("Đã làm mới QR");
    } catch (e: unknown) {
      toast.error((e as { message?: string })?.message || "Lỗi refresh QR");
    }
  };

  const closeSession = async () => {
    if (!id) return;
    try {
      await axiosInstance.post(`/teacher/sessions/${id}/close`);
      toast.success("Đã đóng phiên");
    } catch (e: unknown) {
      toast.error((e as { message?: string })?.message || "Lỗi đóng phiên");
    }
  };

  useEffect(() => {
    load();
    const iv = setInterval(() => setTimeLeft((t) => (t > 0 ? t - 1 : 0)), 1000);
    return () => clearInterval(iv);
  }, [id]);

  useEffect(() => {
    if (timeLeft === 0 && session) {
      refreshQr();
    }
  }, [timeLeft]);

  return (
    <div className="mx-auto max-w-4xl p-6">
      <h1 className="mb-2 text-2xl font-semibold">Phiên điểm danh</h1>
      <p className="mb-4 text-sm text-muted-foreground">QR 30s tự refresh - Sinh viên quét để điểm danh (doc:10.1)</p>
      <div className="flex gap-4">
        <Button className="cursor-pointer" onClick={refreshQr}>
          Làm mới QR
        </Button>
        <Button variant="outline" className="cursor-pointer" onClick={closeSession}>
          Kết thúc điểm danh
        </Button>
        <Button variant="secondary" className="cursor-pointer" onClick={createSession}>
          Tạo phiên mới
        </Button>
      </div>
      {session?.qrToken ? (
        <div className="mt-6 flex flex-col items-center">
          <QRCodeSVG value={session.qrToken} size={256} />
          <p className="mt-2 text-sm">Hết hạn sau: {timeLeft}s</p>
          <p className="mt-1 text-xs text-muted-foreground break-all">{session.qrToken.slice(0, 40)}...</p>
        </div>
      ) : (
        <p className="mt-6 text-sm text-muted-foreground">Chưa có QR - bấm Làm mới QR</p>
      )}
      <div className="mt-6">
        <h2 className="font-semibold">Đã điểm danh: {records.length}</h2>
        <ul className="mt-2 text-sm">
          {records.map((r) => (
            <li key={r.studentId}>
              {r.studentId} - {r.status}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function Component() {
  return <TeacherSessionPage />;
}
