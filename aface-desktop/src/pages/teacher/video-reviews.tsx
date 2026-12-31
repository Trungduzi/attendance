import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleAlert, Eye, RefreshCw } from "lucide-react";
import axiosInstance from "@/services/api/axios";
import { useCurrentUserStore } from "@/store/current-user.store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { toast } from "sonner";

interface Review {
  id: string; studentId: string; mssv: string; name: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reason: string; createdAt: string; decisionReason: string | null;
}

export function VideoReviews({ sessionId }: { sessionId: string }) {
  const userId = useCurrentUserStore((state) => state.user?.id);
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<Review | null>(null);
  const [reason, setReason] = useState("");
  const imageElement = useRef<HTMLImageElement>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const reviews = useQuery({
    queryKey: ["teacher", userId, "video-reviews", sessionId],
    queryFn: async ({ signal }) => (await axiosInstance.get<Review[]>(`/teacher/sessions/${sessionId}/reviews`, { signal, silent: true })).data,
    refetchInterval: 5000,
    retry: false
  });
  const photo = useQuery({
    queryKey: ["teacher", userId, "video-review-photo", selected?.id],
    enabled: Boolean(selected), gcTime: 0, retry: false,
    queryFn: async ({ signal }) => (await axiosInstance.get<Blob>(`/teacher/attendance/reviews/${selected!.id}/image`, { signal, responseType: "blob", silent: true })).data
  });
  useEffect(() => {
    const element = imageElement.current;
    if (!photo.data || !element) return;
    const url = URL.createObjectURL(photo.data); element.src = url;
    return () => { element.removeAttribute("src"); URL.revokeObjectURL(url); };
  }, [photo.data]);
  const decision = useMutation({
    mutationFn: (value: "APPROVE" | "REJECT") => axiosInstance.post(`/teacher/attendance/reviews/${selected!.id}`, { decision: value, reason: reason.trim() }, { silent: true }),
    onSuccess: () => { setSelected(null); toast.success("Đã lưu kết quả kiểm tra và lý do."); void queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] === "teacher" && query.queryKey[2] !== "video-review-photo" }); }
  });
  const pending = reviews.data?.filter((item) => item.status === "PENDING") ?? [];
  return <section className="workspace-panel min-w-0 overflow-hidden">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-4 sm:px-5">
      <h2 className="flex items-center gap-2 font-semibold"><CircleAlert aria-hidden="true" className="size-5 text-amber-700" />Yêu cầu kiểm tra video <span className="rounded-full bg-amber-100 px-2 py-0.5 text-sm text-amber-900">{pending.length} chờ duyệt</span></h2>
      <Button variant="outline" size="sm" className="min-h-11" disabled={reviews.isFetching} onClick={() => void reviews.refetch()}><RefreshCw aria-hidden="true" />Cập nhật</Button>
    </div>
    <p className="px-4 pt-4 text-sm text-muted-foreground sm:px-5">AI chưa đủ chắc chắn để tự ghi nhận. Kiểm tra ảnh và xác nhận sinh viên có mặt thực tế trước khi duyệt. Ảnh chỉ tải khi mở chi tiết.</p>
    {reviews.isPending ? <p role="status" className="p-4 text-sm">Đang tải yêu cầu…</p> : reviews.isError ? <p role="alert" className="p-4 text-sm text-rose-700">Không tải được yêu cầu. Vui lòng nhấn Cập nhật.</p> : !reviews.data?.length ? <p className="p-4 text-sm text-muted-foreground">Chưa có yêu cầu kiểm tra.</p> : <ul className="divide-y px-4 sm:px-5">{reviews.data.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div className="min-w-0"><p className="font-medium">{item.name} <span className="text-sm text-muted-foreground">· {item.mssv}</span></p><p className="mt-1 text-sm text-muted-foreground">{item.status === "PENDING" ? "Chưa ghi nhận có mặt · Chờ kiểm tra" : item.status === "APPROVED" ? "Đã duyệt có mặt" : "Đã từ chối / yêu cầu xử lý lại"}</p></div><Button variant="outline" className="min-h-11" onClick={() => { setReason(""); setImageLoaded(false); decision.reset(); setSelected(item); }}><Eye aria-hidden="true" />Xem chi tiết</Button></li>)}</ul>}
    <Dialog open={Boolean(selected)} onOpenChange={(open) => { if (!open && !decision.isPending) setSelected(null); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>Kiểm tra điểm danh · {selected?.name}</DialogTitle><DialogDescription>{selected?.mssv} · Ảnh trích từ video sinh viên đã gửi, không phải ảnh hồ sơ.</DialogDescription></DialogHeader>
        {photo.isPending ? <p role="status">Đang tải ảnh…</p> : photo.isError ? <div role="alert"><p className="text-sm text-rose-700">Không tải được ảnh.</p><Button variant="outline" className="mt-2" onClick={() => void photo.refetch()}>Thử tải lại</Button></div> : photo.data && <img ref={imageElement} onLoad={() => setImageLoaded(true)} onError={() => setImageLoaded(false)} alt={`Ảnh điểm danh của ${selected?.name}`} className="max-h-72 w-full rounded-lg bg-slate-950 object-contain" />}
        <p className="text-sm leading-6 text-muted-foreground">{selected?.reason}</p>
        {selected?.status === "PENDING" ? <><label htmlFor="video-review-reason" className="text-sm font-medium">Lý do quyết định <span className="text-rose-700">*</span></label><textarea id="video-review-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} rows={3} className="w-full rounded-md border bg-background p-3 text-sm focus-visible:outline-2 focus-visible:outline-primary" placeholder="Ví dụ: Đã kiểm tra trực tiếp, sinh viên có mặt tại lớp." /><p className="text-xs text-muted-foreground">Duyệt sẽ ghi có mặt. Từ chối sẽ ghi vắng và lưu lý do trong lịch sử điều chỉnh.</p><div className="flex flex-col gap-2 sm:flex-row"><Button className="min-h-11 flex-1" disabled={!reason.trim() || decision.isPending || !imageLoaded || photo.isError} onClick={() => decision.mutate("APPROVE")}>Duyệt có mặt</Button><Button variant="outline" className="min-h-11 flex-1" disabled={!reason.trim() || decision.isPending || !imageLoaded || photo.isError} onClick={() => decision.mutate("REJECT")}>Từ chối · Ghi vắng</Button></div></> : <p className="rounded-lg bg-muted p-3 text-sm">Lý do đã lưu: {selected?.decisionReason || "Không có"}</p>}
        {decision.isPending && <p role="status" className="text-sm">Đang lưu kết quả…</p>}
        {decision.isError && <p role="alert" className="text-sm text-rose-700">{decision.error instanceof Error ? decision.error.message : "Không lưu được kết quả. Vui lòng thử lại."}</p>}
      </DialogContent>
    </Dialog>
  </section>;
}
