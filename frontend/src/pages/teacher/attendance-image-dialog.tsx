import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import axiosInstance from "@/services/api/axios";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { AttendanceRow } from "./teacher-data";

export function AttendanceImageDialog({ record, onClose }: { record: AttendanceRow; onClose: () => void }) {
  const [source, setSource] = useState<string | null>(null);
  const image = useQuery({
    queryKey: ["teacher", "attendance-image", record.sessionId, record.recordId],
    queryFn: async ({ signal }) => (await axiosInstance.get<Blob>(`/teacher/sessions/${record.sessionId}/records/${record.recordId}/image`, { responseType: "blob", silent: true, signal })).data,
    gcTime: 0,
    retry: false
  });
  useEffect(() => {
    if (!image.data) return;
    const reader = new FileReader();
    reader.onload = () => setSource(typeof reader.result === "string" ? reader.result : null);
    reader.readAsDataURL(image.data);
    return () => reader.abort();
  }, [image.data]);
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-w-[calc(100%_-_2rem)] rounded-2xl sm:max-w-lg">
      <DialogHeader><DialogTitle>Ảnh điểm danh</DialogTitle><DialogDescription>{record.name} · {record.mssv}</DialogDescription></DialogHeader>
      {image.isError ? <div role="alert" className="space-y-3 text-sm text-rose-700"><p>Không tải được ảnh điểm danh. Vui lòng thử lại.</p><Button variant="outline" className="min-h-11" onClick={() => void image.refetch()}>Thử lại</Button></div> : source ? <img src={source} alt={`Ảnh điểm danh của ${record.name}`} className="max-h-[60vh] w-full rounded-xl bg-slate-50 object-contain" /> : <p role="status" className="py-12 text-center text-sm text-slate-600">Đang tải ảnh điểm danh…</p>}
    </DialogContent>
  </Dialog>;
}
