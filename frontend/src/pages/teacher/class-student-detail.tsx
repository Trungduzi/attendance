import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CalendarDays, ClipboardList, UserRound } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import axiosInstance from "@/services/api/axios";
import { useCurrentUserStore } from "@/store/current-user.store";
import { useTeacherStudent } from "./class-data";
import { formatSchoolDate } from "./teacher-data";
import { ErrorNotice } from "./teacher-ui";

export default function ClassStudentDetailPage() {
  const { id, studentId } = useParams();
  const [params] = useSearchParams();
  const userId = useCurrentUserStore((state) => state.user?.id);
  const detail = useTeacherStudent(id, studentId);
  const [loadedImage, setLoadedImage] = useState<{ studentId: string | undefined; data: string } | null>(null);
  const imageUrl = loadedImage && loadedImage.studentId === studentId ? loadedImage.data : null;
  const image = useQuery({
    queryKey: ["teacher", userId, "class", id, "student", studentId, "image"],
    queryFn: async ({ signal }) => (await axiosInstance.get<Blob>(`/teacher/classes/${id}/students/${studentId}/image`, { signal, silent: true, responseType: "blob" })).data,
    enabled: detail.data?.hasReferenceImage === true,
    gcTime: 0,
    retry: false
  });
  useEffect(() => {
    if (!image.data) return;
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === "string") setLoadedImage({ studentId, data: reader.result }); };
    reader.readAsDataURL(image.data);
    return () => reader.abort();
  }, [image.data, studentId]);
  const from = params.get("from") || "ACTIVE";
  const back = `/teacher/classes/${id}?tab=students&from=${encodeURIComponent(from)}`;
  const student = detail.data;
  return <div className="space-y-6">
    <Button asChild variant="ghost" className="min-h-11 px-0 hover:bg-transparent hover:text-sky-700"><Link to={back}><ArrowLeft aria-hidden="true" />Quay lại danh sách sinh viên</Link></Button>
    {detail.isPending && <p role="status" className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-600">Đang tải thông tin sinh viên…</p>}
    {detail.isError && <ErrorNotice error={detail.error} retry={() => void detail.refetch()} />}
    {student && <>
      <header className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="grid h-28 w-28 shrink-0 place-items-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">{student.hasReferenceImage && imageUrl && !image.isError ? <img src={imageUrl} alt={`Ảnh khuôn mặt mẫu của ${student.name}`} className="h-full w-full object-contain" /> : <UserRound aria-hidden="true" className="h-12 w-12 text-slate-400" />}</div>
        <div className="min-w-0 flex-1"><p className="text-xs font-bold uppercase tracking-[.14em] text-sky-700">Sinh viên · {student.courseClassCode}</p><h1 className="mt-1 font-serif text-3xl font-semibold">{student.name}</h1><p className="mt-2 text-sm text-slate-600">{student.mssv} · {student.className || "Chưa có lớp hành chính"}</p><p className="mt-1 text-sm text-slate-600">{student.courseName || "Lớp học phần"}</p>{!student.hasReferenceImage ? <p className="mt-2 text-xs text-slate-500">Chưa có ảnh mẫu được lưu.</p> : image.isError ? <p role="alert" className="mt-2 text-sm text-rose-700">Không tải được ảnh mẫu. <button className="font-semibold underline" onClick={() => void image.refetch()}>Thử lại</button></p> : !imageUrl ? <p role="status" className="mt-2 text-xs text-slate-500">Đang tải ảnh mẫu…</p> : null}</div>
        <div className="rounded-xl border border-rose-100 bg-rose-50 px-5 py-4"><p className="text-sm text-rose-800">Số buổi vắng</p><p className="mt-1 text-3xl font-bold tabular-nums text-rose-800">{student.absenceCount}</p></div>
      </div></header>
      <section className="space-y-4" aria-labelledby="absence-heading"><div><h2 id="absence-heading" className="text-lg font-bold">Chi tiết các buổi vắng</h2><p className="mt-1 text-sm text-slate-600">Chỉ tính buổi có kết quả vắng đã ghi nhận. Lý do đánh vắng là nội dung giảng viên đã nhập khi điều chỉnh.</p></div>
        {student.absences.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><CalendarDays aria-hidden="true" className="mx-auto h-9 w-9 text-slate-400" /><p className="mt-3 font-semibold">Chưa có buổi vắng được ghi nhận</p><p className="mt-1 text-sm text-slate-600">Các buổi chưa có kết quả không được tính là vắng.</p></div> : <div className="space-y-3">{student.absences.map((absence) => <article key={absence.sessionId} className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">{absence.date ? formatSchoolDate(absence.date) : "Chưa có ngày học"}</h3><span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-800">Vắng</span>{absence.sessionStatus === "OPEN" && <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">Phiên đang mở</span>}</div><p className="mt-2 text-sm text-slate-600">{absence.startTiet != null && absence.endTiet != null ? `Tiết ${absence.startTiet}–${absence.endTiet}` : "Chưa có tiết học"}</p></div><Button asChild variant="outline" className="min-h-11"><Link to={`/teacher/reports?sessionId=${absence.sessionId}`}><ClipboardList aria-hidden="true" />Xem kết quả buổi</Link></Button></div><dl className="mt-4 space-y-3 border-t pt-4 text-sm"><div><dt className="font-semibold text-slate-700">Lý do nghỉ</dt><dd className="mt-1 text-slate-600">Chưa có thông tin sinh viên cung cấp.</dd></div><div><dt className="font-semibold text-slate-700">Lý do giảng viên đánh vắng</dt><dd className="mt-1 whitespace-pre-wrap break-words text-slate-600">{absence.manualOverride && absence.reason ? absence.reason : "Không có lý do được ghi nhận."}</dd></div></dl></article>)}</div>}
      </section>
    </>}
  </div>;
}
