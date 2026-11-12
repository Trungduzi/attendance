import { useMemo, useState } from "react";
import { BookOpen, CalendarDays, ChevronRight, Search, Users } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatSchoolDate } from "./teacher-data";
import { ErrorNotice } from "./teacher-ui";
import { classLabels, useTeacherClasses } from "./class-data";
import type { ClassState } from "./class-data";

const tabs: ClassState[] = ["ACTIVE", "COMPLETED", "UPCOMING", "NO_SCHEDULE"];
export default function TeacherClassesPage() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const classes = useTeacherClasses();
  const requested = params.get("state") as ClassState | null;
  const state: ClassState = requested && tabs.includes(requested) ? requested : "ACTIVE";
  const counts = useMemo(() => Object.fromEntries(tabs.map((tab) => [tab, classes.data?.filter((item) => item.state === tab).length ?? 0])), [classes.data]);
  const items = (classes.data ?? []).filter((item) => item.state === state && `${item.classCode} ${item.courseName ?? ""} ${item.courseCode ?? ""}`.toLocaleLowerCase("vi").includes(search.trim().toLocaleLowerCase("vi")));
  return <div className="space-y-6">
    <header><p className="text-xs font-bold uppercase tracking-[.14em] text-sky-700">Không gian giảng viên</p><h1 className="mt-1 font-serif text-3xl font-semibold">Lớp học phần</h1><p className="mt-2 text-sm text-slate-600">Theo dõi lớp được phân công, danh sách sinh viên và kết quả từng buổi.</p></header>
    <nav aria-label="Phân loại lớp học" className="flex flex-wrap gap-2">{tabs.map((tab) => <button key={tab} aria-pressed={state === tab} onClick={() => setParams({ state: tab })} className={`min-h-11 rounded-xl border px-4 text-sm font-semibold transition ${state === tab ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>{classLabels[tab]} <span className="ml-1 opacity-80">{classes.isPending || classes.isError ? "—" : counts[tab]}</span></button>)}</nav>
    <div className="relative max-w-md"><label htmlFor="class-search" className="sr-only">Tìm lớp hoặc môn học</label><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-500" /><Input id="class-search" className="min-h-11 bg-white pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo mã lớp hoặc tên môn" /></div>
    <p className="text-sm text-slate-600">{state === "ACTIVE" ? "Lớp đã bắt đầu và chưa qua ngày học cuối cùng." : state === "COMPLETED" ? "Lớp có ngày học cuối cùng trước hôm nay." : state === "UPCOMING" ? "Lớp có buổi đầu tiên trong tương lai." : "Lớp được phân công nhưng chưa có ngày học."} Phân loại dựa trên lịch đã nhập, theo giờ Việt Nam.</p>
    {classes.isPending ? <p role="status" className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-600">Đang tải lớp học phần…</p> : classes.isError ? <ErrorNotice error={classes.error} retry={() => void classes.refetch()} /> : items.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><BookOpen aria-hidden="true" className="mx-auto h-9 w-9 text-slate-400" /><h2 className="mt-3 font-semibold">{search.trim() ? "Không tìm thấy lớp phù hợp" : `Chưa có lớp ${classLabels[state].toLocaleLowerCase("vi")}`}</h2><p className="mt-2 text-sm text-slate-600">{search.trim() ? "Thử tìm bằng tên môn hoặc mã lớp khác." : "Kiểm tra nhóm khác hoặc liên hệ phòng Đào tạo nếu thiếu lịch."}</p></div> : <div className="grid gap-4 lg:grid-cols-2">{items.map((item) => <article key={item.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm font-bold text-sky-800">{item.classCode}</p><h2 className="mt-1 text-lg font-bold">{item.courseName || item.courseCode || "Lớp học phần"}</h2><p className="mt-1 text-sm text-slate-500">{item.courseCode || "Chưa có mã môn"}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{classLabels[item.state]}</span></div><div className="mt-5 grid gap-3 border-t pt-4 text-sm text-slate-600 sm:grid-cols-2"><span className="flex items-center gap-2"><Users aria-hidden="true" className="h-4 w-4 text-sky-700" />{item.studentCount} sinh viên đăng ký</span><span className="flex items-center gap-2"><CalendarDays aria-hidden="true" className="h-4 w-4 text-sky-700" />{item.scheduleCount} buổi học</span><span className="sm:col-span-2">{item.firstDate && item.lastDate ? `${formatSchoolDate(item.firstDate)} – ${formatSchoolDate(item.lastDate)}` : "Chưa có ngày học"}</span></div><Button asChild variant="outline" className="mt-5 min-h-11 w-full"><Link to={`/teacher/classes/${item.id}?from=${state}`}>Xem lớp học <ChevronRight aria-hidden="true" /></Link></Button></article>)}</div>}
  </div>;
}
