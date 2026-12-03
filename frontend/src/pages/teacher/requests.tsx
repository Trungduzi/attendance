import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/common/page-sections";
import { Button } from "@/components/ui/button";
import axiosInstance from "@/services/api/axios";
import { displayDate } from "../student/student-data";
import { ErrorNotice } from "./teacher-ui";
interface Item { id: string; type: "LEAVE" | "APPEAL"; status: "PENDING" | "APPROVED" | "REJECTED"; reason: string; decisionReason: string | null; attachmentName: string | null; date: string; classCode: string; courseName: string; studentName: string; mssv: string; }
const labels = { PENDING: "Chờ xử lý", APPROVED: "Đã duyệt", REJECTED: "Không duyệt" };
function RequestCard({ item }: { item: Item }) {
  const client = useQueryClient(); const [reason, setReason] = useState(""); const [status, setStatus] = useState("PRESENT");
  const decision = useMutation({ mutationFn: (approve: boolean) => axiosInstance.post(`/teacher/requests/${item.id}/decision`, { approve, reason, attendanceStatus: status }, { silent: true }), onSuccess: () => { void client.invalidateQueries({ queryKey: ["teacher", "requests"] }); void client.invalidateQueries({ queryKey: ["teacher"] }); } });
  const download = useMutation({ mutationFn: async () => {
    const response = await axiosInstance.get<Blob>(`/teacher/requests/${item.id}/attachment`, { responseType: "blob", silent: true });
    const url = URL.createObjectURL(response.data); const link = document.createElement("a"); link.href = url; link.download = item.attachmentName || "minh-chung"; document.body.appendChild(link); link.click(); link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } });
  return <article className="space-y-3 border-t py-5 text-sm"><div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold">{item.studentName} · {item.mssv}</h2><span className="font-semibold">{labels[item.status]}</span></div>
    <p>{item.type === "LEAVE" ? "Xin phép vắng" : "Khiếu nại điểm danh"} · {item.classCode} · {item.courseName} · {displayDate(item.date)}</p><p className="whitespace-pre-wrap text-slate-600">Lý do: {item.reason}</p>
    {item.attachmentName && <Button type="button" variant="outline" disabled={download.isPending} onClick={() => download.mutate()}>Tải minh chứng: {item.attachmentName}</Button>}{download.isError && <ErrorNotice error={download.error} />}
    {item.status === "PENDING" ? <div className="grid gap-3 rounded-md bg-slate-50 p-4"><label className="grid gap-2 font-medium">Phản hồi cho sinh viên<textarea maxLength={980} className="min-h-20 rounded-md border bg-white p-3 font-normal" value={reason} onChange={e => setReason(e.target.value)} /></label>
      {item.type === "APPEAL" && <label className="grid gap-2 font-medium">Kết quả nếu duyệt khiếu nại<select className="min-h-11 rounded-md border bg-white px-3 font-normal" value={status} onChange={e => setStatus(e.target.value)}><option value="PRESENT">Có mặt</option><option value="LATE">Đi muộn</option><option value="ABSENT">Vắng</option></select></label>}
      {item.type === "LEAVE" && <p className="text-slate-600">Duyệt đơn không tự thay đổi kết quả điểm danh.</p>}{decision.isError && <ErrorNotice error={decision.error} />}
      <div className="flex flex-wrap gap-2"><Button disabled={!reason.trim() || decision.isPending} onClick={() => decision.mutate(true)}>Duyệt</Button><Button variant="outline" disabled={!reason.trim() || decision.isPending} onClick={() => decision.mutate(false)}>Không duyệt</Button></div></div> : <p className="whitespace-pre-wrap">Phản hồi: {item.decisionReason}</p>}
  </article>;
}
export default function TeacherRequestsPage() {
  const requests = useQuery({ queryKey: ["teacher", "requests"], queryFn: async () => (await axiosInstance.get<Item[]>("/teacher/requests", { silent: true })).data });
  const [filter, setFilter] = useState("PENDING"); const items = requests.data?.filter(i => filter === "ALL" || i.status === filter) ?? [];
  return <div className="workspace-page"><PageHeader title="Đơn và khiếu nại" description="Xem và xử lý yêu cầu của sinh viên trong các lớp được phân công." /><section className="workspace-panel space-y-4 p-5 sm:p-6"><label className="grid max-w-xs gap-2 text-sm font-medium">Trạng thái<select className="min-h-11 rounded-md border bg-white px-3" value={filter} onChange={e => setFilter(e.target.value)}><option value="PENDING">Chờ xử lý</option><option value="ALL">Tất cả</option><option value="APPROVED">Đã duyệt</option><option value="REJECTED">Không duyệt</option></select></label>
    {requests.isPending && <p>Đang tải…</p>}{requests.isError && <ErrorNotice error={requests.error} retry={() => void requests.refetch()} />}{requests.data && items.length === 0 && <p className="text-sm text-slate-600">Không có yêu cầu phù hợp.</p>}{items.map(item => <RequestCard key={item.id} item={item} />)}</section></div>;
}
