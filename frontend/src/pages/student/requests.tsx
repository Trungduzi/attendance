import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/common/page-sections";
import { Button } from "@/components/ui/button";
import axiosInstance from "@/services/api/axios";
import { useStudentSchedules, displayDate, todayInVietnam } from "./student-data";
import { ErrorNotice } from "../teacher/teacher-ui";

interface RequestItem { id: string; type: "LEAVE" | "APPEAL"; status: "PENDING" | "APPROVED" | "REJECTED"; reason: string; decisionReason: string | null; attachmentName: string | null; date: string; classCode: string; courseName: string; }
const labels = { PENDING: "Chờ xử lý", APPROVED: "Đã duyệt", REJECTED: "Không duyệt" };
export default function StudentRequestsPage() {
  const client = useQueryClient();
  const schedules = useStudentSchedules();
  const requests = useQuery({ queryKey: ["student", "requests"], queryFn: async () => (await axiosInstance.get<RequestItem[]>("/student/requests", { silent: true })).data });
  const [type, setType] = useState<"LEAVE" | "APPEAL">("LEAVE");
  const [scheduleId, setScheduleId] = useState("");
  const [reason, setReason] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [sent, setSent] = useState(false);
  const options = (schedules.data ?? []).filter(s => type === "LEAVE" ? s.date >= todayInVietnam() : Boolean(s.sessionId && s.attendanceStatus));
  const submit = useMutation({ mutationFn: async () => {
    const schedule = options.find(s => s.id === scheduleId);
    if (!schedule) throw new Error("Vui lòng chọn buổi học phù hợp.");
    const form = new FormData(); form.append("scheduleId", schedule.id); form.append("type", type); form.append("reason", reason);
    if (type === "APPEAL" && schedule.sessionId) form.append("sessionId", schedule.sessionId);
    if (attachment) form.append("attachment", attachment);
    await axiosInstance.post("/student/requests", form, { silent: true, headers: { "Content-Type": undefined } });
  }, onSuccess: () => { setReason(""); setScheduleId(""); setAttachment(null); setSent(true); void client.invalidateQueries({ queryKey: ["student", "requests"] }); } });
  return <div className="workspace-page"><PageHeader title="Đơn và khiếu nại" description="Gửi đơn xin phép vắng hoặc đề nghị giảng viên kiểm tra lại kết quả điểm danh." />
    <section className="workspace-panel space-y-4 p-5 sm:p-6"><h2 className="text-lg font-semibold">Tạo yêu cầu</h2>
      <p className="text-sm text-slate-600">Đơn xin phép dành cho buổi hôm nay hoặc sắp tới. Đơn được duyệt không tự thay đổi kết quả điểm danh.</p>
      <form className="grid gap-4" onSubmit={e => { e.preventDefault(); setSent(false); submit.mutate(); }}>
        <label className="grid gap-2 text-sm font-medium">Loại yêu cầu<select className="min-h-11 rounded-md border bg-white px-3" value={type} onChange={e => { setType(e.target.value as "LEAVE" | "APPEAL"); setScheduleId(""); }}><option value="LEAVE">Xin phép vắng</option><option value="APPEAL">Khiếu nại điểm danh</option></select></label>
        <label className="grid gap-2 text-sm font-medium">Buổi học<select required className="min-h-11 rounded-md border bg-white px-3" value={scheduleId} onChange={e => setScheduleId(e.target.value)}><option value="">Chọn buổi học</option>{options.map(s => <option key={s.id} value={s.id}>{displayDate(s.date)} · {s.classCode} · {s.courseName} · tiết {s.startTiet}–{s.endTiet}</option>)}</select></label>
        {options.length === 0 && <p className="text-sm text-slate-600">Không có buổi học phù hợp với loại yêu cầu này.</p>}
        <label className="grid gap-2 text-sm font-medium">Lý do<textarea required maxLength={2000} className="min-h-28 rounded-md border p-3 font-normal" value={reason} onChange={e => setReason(e.target.value)} /></label>
        <label className="grid gap-2 text-sm font-medium">Minh chứng (không bắt buộc)<input key={sent ? "sent" : "editing"} type="file" accept=".pdf,image/jpeg,image/png" onChange={e => setAttachment(e.target.files?.[0] ?? null)} className="text-sm font-normal" /><span className="font-normal text-slate-500">PDF, JPG hoặc PNG; tối đa 5 MB.</span></label>
        {submit.isError && <ErrorNotice error={submit.error} />}{sent && <p role="status" className="text-sm text-emerald-700">Đã gửi yêu cầu. Giảng viên sẽ xem xét.</p>}
        <Button className="w-fit" type="submit" disabled={submit.isPending || !scheduleId || !reason.trim()}>{submit.isPending ? "Đang gửi…" : "Gửi yêu cầu"}</Button>
      </form></section>
    <section className="workspace-panel space-y-4 p-5 sm:p-6"><h2 className="text-lg font-semibold">Yêu cầu đã gửi</h2>{requests.isPending && <p>Đang tải…</p>}{requests.isError && <ErrorNotice error={requests.error} retry={() => void requests.refetch()} />}
      {requests.data?.length === 0 && <p className="text-sm text-slate-600">Bạn chưa gửi yêu cầu nào.</p>}
      {requests.data?.map(item => <article key={item.id} className="space-y-2 border-t py-4 text-sm"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{item.type === "LEAVE" ? "Xin phép vắng" : "Khiếu nại điểm danh"} · {item.classCode}</h3><span className="font-semibold">{labels[item.status]}</span></div><p>{item.courseName} · {displayDate(item.date)}</p><p className="whitespace-pre-wrap text-slate-600">Lý do: {item.reason}</p>{item.decisionReason && <p className="whitespace-pre-wrap">Phản hồi: {item.decisionReason}</p>}{item.attachmentName && <p>Minh chứng: {item.attachmentName}</p>}</article>)}
    </section></div>;
}
