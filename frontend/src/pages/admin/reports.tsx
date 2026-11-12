import { useState } from "react";

import axiosInstance from "@/services/api/axios";
import { toast } from "sonner";

import { FormSection, PageHeader } from "@/components/common/page-sections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface RecordRow {
  mssv: string;
  name: string;
  status: string;
  roomName: string;
  distanceM: number | null;
  faceConfidence: number | null;
  livenessPassed: boolean | null;
  createdAt: string;
}

export default function AdminReportsPage() {
  const [sessionId, setSessionId] = useState("");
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
      if ((e as { response?: { status?: number } })?.response?.status === 429)
        toast.error("429 Quá nhiều yêu cầu, thử lại sau");
      else toast.error((e as { message?: string })?.message || "Lỗi tải");
    } finally {
      setLoading(false);
    }
  };

  const exportExcel = async () => {
    if (!sessionId.trim()) return toast.error("Nhập sessionId");
    try {
      const res = await axiosInstance.get(`/admin/reports/export?sessionId=${sessionId.trim()}&format=excel`, {
        responseType: "blob"
      });
      const blob = new Blob([res.data as BlobPart], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `attendance-${sessionId.trim()}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Đã tải Excel (admin)");
    } catch (e: unknown) {
      const status = (e as { response?: { status?: number } })?.response?.status;
      if (status === 429) toast.error("429 Quá nhiều yêu cầu, thử lại sau 60s (bucket4j)");
      else {
        const resp = (e as { response?: { data?: unknown } })?.response?.data;
        let msg = "Lỗi export";
        if (resp instanceof Blob) {
          try {
            const t = JSON.parse(await resp.text());
            msg = t.message || msg;
          } catch {
            /* Keep the fallback message for non-JSON errors. */
          }
        }
        toast.error(msg);
      }
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Báo cáo điểm danh" description="Tra cứu kết quả theo mã phiên và tải báo cáo Excel." />
      <FormSection title="Tra cứu phiên điểm danh">
        <div className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
          <div className="grid min-w-0 gap-2">
            <Label htmlFor="report-session">Mã phiên điểm danh</Label>
            <Input
              id="report-session"
              value={sessionId}
              onChange={(e) => setSessionId(e.target.value)}
              placeholder="Nhập mã phiên điểm danh"
            />
          </div>
          <Button className="w-full sm:w-auto" onClick={load} disabled={loading}>
            {loading ? "Đang tải..." : "Xem"}
          </Button>
          <Button variant="outline" className="w-full sm:w-auto" onClick={exportExcel}>
            Tải Excel
          </Button>
        </div>
      </FormSection>
      {records.length === 0 ? (
        <p className="workspace-panel px-5 py-12 text-center text-sm text-slate-500">
          Nhập mã phiên để xem kết quả điểm danh.
        </p>
      ) : (
        <div className="overflow-x-auto workspace-panel">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="p-2 text-left">MSSV</th>
                <th className="p-2 text-left">Tên</th>
                <th className="p-2 text-left">Phòng</th>
                <th className="p-2 text-left">KC</th>
                <th className="p-2 text-left">Face</th>
                <th className="p-2 text-left">Created</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.mssv + r.createdAt} className="border-t">
                  <td className="p-2">{r.mssv}</td>
                  <td className="p-2">{r.name}</td>
                  <td className="p-2">{r.roomName}</td>
                  <td className="p-2">{r.distanceM?.toFixed(0) ?? "-"}</td>
                  <td className="p-2">{r.faceConfidence != null ? (r.faceConfidence * 100).toFixed(1) + "%" : "-"}</td>
                  <td className="p-2 text-xs">{r.createdAt?.slice(0, 19)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
export function Component() {
  return <AdminReportsPage />;
}
