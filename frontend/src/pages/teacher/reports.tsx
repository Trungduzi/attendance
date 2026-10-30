import { useEffect, useState } from "react";

import axiosInstance from "@/services/api/axios";
import { toast } from "sonner";
import { useSearchParams } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface RecordRow { mssv: string; name: string; status: string; roomName: string; distanceM: number | null; faceConfidence: number | null; livenessPassed: boolean | null; createdAt: string; }

export default function TeacherReportsPage() {
  const [searchParams] = useSearchParams();
  const [sessionId, setSessionId] = useState(() => searchParams.get("sessionId") || "");
  const [records, setRecords] = useState<RecordRow[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    if (!sessionId.trim()) return toast.error("Nhập sessionId");
    setLoading(true);
    try {
      const { data } = await axiosInstance.get(`/teacher/sessions/${sessionId.trim()}/records`);
      const list = (data as { data?: RecordRow[] })?.data ?? (data as RecordRow[]);
      setRecords(Array.isArray(list) ? list : []);
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { message?: string }; status?: number }; message?: string })?.response?.data?.message || (e as { message?: string })?.message || "Lỗi tải";
      if ((e as { response?: { status?: number } })?.response?.status === 429) toast.error("Quá nhiều yêu cầu (429), thử lại sau 60s");
      else toast.error(msg);
    } finally { setLoading(false); }
  };

  useEffect(() => { if (sessionId) void load(); }, []);

  const exportExcel = async () => {
    if (!sessionId.trim()) return toast.error("Nhập sessionId");
    try {
      const res = await axiosInstance.get(`/teacher/reports/export?sessionId=${sessionId.trim()}&format=excel`, { responseType: "blob" });
      const blob = new Blob([res.data as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = `attendance-${sessionId.trim()}.xlsx`; a.click(); URL.revokeObjectURL(url);
      toast.success("Đã tải Excel");
    } catch (e: unknown) {
      const status = (e as { response?: { status?: number } })?.response?.status;
      if (status === 429) toast.error("429 Quá nhiều yêu cầu, thử lại sau 60s (bucket4j)");
      else {
        const resp = (e as { response?: { data?: unknown } })?.response?.data;
        let msg = "Lỗi export";
        if (resp instanceof Blob) { try { const t = JSON.parse(await resp.text()); msg = t.message || msg; } catch {} }
        toast.error(msg);
      }
    }
  };

  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold">Báo cáo điểm danh (Giáo viên)</h1>
      <p className="mb-4 text-sm text-muted-foreground">GET /api/teacher/sessions/{"{id}"}/records + Export Excel (POI) - 429 via bucket4j (10/min)</p>
      <div className="mb-4 flex gap-2">
        <div className="grid flex-1 gap-1"><Label>SessionId</Label><Input value={sessionId} onChange={(e)=>setSessionId(e.target.value)} placeholder="paste sessionId từ /teacher/session/:id" /></div>
        <Button className="mt-6 cursor-pointer" onClick={load} disabled={loading}>{loading?"Đang tải...":"Xem"}</Button>
        <Button variant="outline" className="mt-6 cursor-pointer" onClick={exportExcel}>Export Excel</Button>
      </div>
      {records.length===0 ? <p className="text-sm text-muted-foreground">Chưa có dữ liệu - nhập sessionId</p> : (
        <div className="overflow-x-auto rounded border">
          <table className="w-full text-sm"><thead className="bg-muted"><tr><th className="p-2 text-left">MSSV</th><th className="p-2 text-left">Tên</th><th className="p-2 text-left">Phòng</th><th className="p-2 text-left">KC</th><th className="p-2 text-left">Face</th><th className="p-2 text-left">Liveness</th><th className="p-2 text-left">Thời gian</th></tr></thead>
            <tbody>{records.map((r)=> <tr key={r.mssv+r.createdAt} className="border-t"><td className="p-2">{r.mssv}</td><td className="p-2">{r.name}</td><td className="p-2">{r.roomName}</td><td className="p-2">{r.distanceM!=null? r.distanceM.toFixed(0):"-"}</td><td className="p-2">{r.faceConfidence!=null? (r.faceConfidence*100).toFixed(1)+"%":"-"}</td><td className="p-2">{r.livenessPassed!=null? String(r.livenessPassed):"-"}</td><td className="p-2 text-xs">{r.createdAt?.slice(0,19)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
export function Component(){ return <TeacherReportsPage/>; }
