import { useCallback, useEffect, useState } from "react";

import { useAttendanceSocket } from "@/hooks/use-attendance-socket";
import axiosInstance from "@/services/api/axios";
import { QRCodeSVG } from "qrcode.react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

interface SessionInfo {
  sessionId: string;
  qrToken: string;
  expiresAt: string;
  status?: string;
}
interface RecordItem {
  studentId: string;
  mssv?: string;
  name?: string;
  status: string;
  distanceM?: number;
  faceConfidence?: number;
  createdAt?: string;
}

export default function TeacherSessionPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [timeLeft, setTimeLeft] = useState(30);

  const load = async () => {
    if (!id) return;
    try {
      const { data } = await axiosInstance.get(`/teacher/sessions/${id}`);
      const raw =
        (data as { data?: { session?: Record<string, unknown>; records?: RecordItem[]; presentCount?: number } })
          ?.data ?? (data as { session?: Record<string, unknown>; records?: RecordItem[] });
      const s = (raw as { session?: Record<string, unknown> })?.session as Record<string, unknown> | undefined;
      const sessObj = (s ?? raw) as Record<string, unknown>;
      if (sessObj?.qrTokenHash || sessObj?.qrToken) {
        setSession({
          sessionId: (sessObj.id as string) || (sessObj.sessionId as string) || id,
          qrToken: (sessObj.qrTokenHash as string) || (sessObj.qrToken as string),
          expiresAt: (sessObj.qrExpiresAt as string) || (sessObj.expiresAt as string),
          status: sessObj.status as string
        });
        const exp = sessObj.qrExpiresAt || sessObj.expiresAt;
        if (typeof exp === "string") {
          const diff = Math.max(0, Math.floor((new Date(exp).getTime() - Date.now()) / 1000));
          setTimeLeft(diff || 30);
        }
      }
      const recs = (raw as { records?: RecordItem[] })?.records;
      if (recs) setRecords(recs);
    } catch {
      // silent
    }
  };

  const handleCopy = () => {
    if (session?.qrToken) {
      navigator.clipboard
        .writeText(session.qrToken)
        .then(() => {
          toast.success("Đã copy QR token vào clipboard");
        })
        .catch(() => {
          toast.error("Không thể copy QR token");
        });
    }
  };

  const handleSocketMessage = useCallback(
    (payload: {
      type: string;
      mssv?: string;
      name?: string;
      studentId?: string;
      status?: string;
      distanceM?: number;
      faceConfidence?: number;
    }) => {
      if (payload.type === "attendance:new") {
        const item: RecordItem = {
          studentId: payload.studentId || "",
          mssv: payload.mssv,
          name: payload.name,
          status: payload.status || "PRESENT",
          distanceM: payload.distanceM,
          faceConfidence: payload.faceConfidence
        };
        setRecords((prev) => {
          if (prev.some((r) => r.studentId === item.studentId)) return prev;
          return [...prev, item];
        });
        toast.success(
          `Mới điểm danh: ${payload.mssv || payload.name || payload.studentId} ${payload.faceConfidence != null ? `face ${(payload.faceConfidence * 100).toFixed(1)}%` : ""}`
        );
      } else if (payload.type === "session:closed") {
        toast.info("Phiên đã được đóng");
        setSession((s) => (s ? { ...s, status: "CLOSED" } : s));
      }
    },
    []
  );

  useAttendanceSocket(id, handleSocketMessage);

  const refreshQr = async () => {
    if (!id) return;
    try {
      const { data } = await axiosInstance.post(`/teacher/sessions/${id}/refresh-qr`);
      const d =
        (data as { data?: { qrToken?: string; expiresAt?: string } })?.data ??
        (data as { qrToken?: string; expiresAt?: string });
      setSession({ sessionId: id, qrToken: d.qrToken!, expiresAt: d.expiresAt! });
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
      setSession((s) => (s ? { ...s, status: "CLOSED" } : s));
      navigate(`/teacher/reports?sessionId=${id}`);
    } catch (e: unknown) {
      toast.error((e as { message?: string })?.message || "Lỗi đóng phiên");
    }
  };

  useEffect(() => {
    load();
  }, [id]);
  useEffect(() => {
    const iv = setInterval(() => setTimeLeft((t) => (t > 0 ? t - 1 : 0)), 1000);
    return () => clearInterval(iv);
  }, []);
  useEffect(() => {
    if (timeLeft === 0 && session && session.status !== "CLOSED") refreshQr();
  }, [timeLeft]);

  return (
    <div className="mx-auto max-w-4xl p-6">
      <h1 className="mb-2 text-2xl font-semibold">Phiên điểm danh</h1>
      <p className="mb-4 text-sm text-muted-foreground">
        QR 30s tự refresh - Realtime STOMP <code className="text-xs">/topic/session/{id}</code> (docx:4.3)
      </p>
      <div className="flex flex-wrap gap-2">
        <Button className="cursor-pointer" onClick={refreshQr}>
          Làm mới QR
        </Button>
        <Button variant="outline" className="cursor-pointer" onClick={closeSession}>
          Kết thúc điểm danh
        </Button>
        <Button variant="secondary" className="cursor-pointer" onClick={load}>
          Tải lại
        </Button>
        {session?.status === "CLOSED" && (
          <span className="rounded bg-red-100 px-3 py-2 text-sm text-red-700">Đã đóng</span>
        )}
      </div>
      {session?.qrToken ? (
        <div className="mt-6 flex flex-col items-center">
          <QRCodeSVG value={session.qrToken} size={256} />
          <p className="mt-2 text-sm">
            Hết hạn sau: {timeLeft}s {session.status === "CLOSED" ? "(đã đóng)" : ""}
          </p>
          <p
            onClick={handleCopy}
            className="mt-1 hover:cursor-pointer hover:underline max-w-full break-all text-xs text-muted-foreground"
          >
            {session.qrToken.slice(0, 40)}...
          </p>
        </div>
      ) : (
        <p className="mt-6 text-sm text-muted-foreground">Chưa có QR - bấm Làm mới QR</p>
      )}
      <div className="mt-6">
        <h2 className="font-semibold">Đã điểm danh: {records.length} (live via WS)</h2>
        <div className="mt-2 overflow-x-auto rounded border">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="p-2 text-left">MSSV</th>
                <th className="p-2 text-left">Tên</th>
                <th className="p-2 text-left">Trạng thái</th>
                <th className="p-2 text-left">KC (m)</th>
                <th className="p-2 text-left">Face</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.studentId} className="border-t">
                  <td className="p-2">{r.mssv || r.studentId.slice(0, 8)}</td>
                  <td className="p-2">{r.name || "-"}</td>
                  <td className="p-2">{r.status}</td>
                  <td className="p-2">{r.distanceM != null ? r.distanceM.toFixed(0) : "-"}</td>
                  <td className="p-2">{r.faceConfidence != null ? `${(r.faceConfidence * 100).toFixed(1)}%` : "-"}</td>
                </tr>
              ))}
              {records.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-4 text-center text-muted-foreground">
                    Chưa có ai - WS đang lắng nghe...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function Component() {
  return <TeacherSessionPage />;
}
