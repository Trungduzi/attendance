import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BookOpen, CalendarDays, Search, Users } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { classLabels, useTeacherClass } from "./class-data";
import { formatSchoolDate, teacherApi } from "./teacher-data";
import { ErrorNotice } from "./teacher-ui";
import { ClassLessonCalendar } from "./class-lesson-calendar";
import { StudentAttendanceDetail } from "./class-student-detail";
import { AbsenceWarningBadge } from "./absence-warning-badge";
import { formatAbsencePercentage } from "./absence-warning";

export default function TeacherClassDetailPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const detail = useTeacherClass(id);
  const [tab, setTab] = useState<"lessons" | "students">(() => params.get("tab") === "students" ? "students" : "lessons");
  const [search, setSearch] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<string | null>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const create = useMutation({ mutationFn: teacherApi.create, onSuccess: (session) => { void queryClient.invalidateQueries({ queryKey: ["teacher"] }); navigate(session.status === "CLOSED" ? `/teacher/reports?sessionId=${session.sessionId}` : `/teacher/session/${session.sessionId}`); } });
  const backState = ["ACTIVE", "COMPLETED", "UPCOMING", "NO_SCHEDULE"].includes(params.get("from") || "") ? params.get("from") : "ACTIVE";
  const current = detail.data?.courseClass;
  const students = detail.data?.students.filter((s) => `${s.mssv} ${s.name} ${s.className}`.toLocaleLowerCase("vi").includes(search.trim().toLocaleLowerCase("vi"))) ?? [];
  return <div className="workspace-page">
    <Button asChild variant="ghost" className="min-h-11 w-fit px-0 hover:bg-transparent hover:text-brand-700"><Link to={`/teacher/classes?state=${backState}`}><ArrowLeft aria-hidden="true" />Quay lại lớp học phần</Link></Button>
    {detail.isPending && <p role="status" className="workspace-panel p-8 text-center text-sm text-slate-600">Đang tải lớp học phần…</p>}
    {detail.isError && <ErrorNotice error={detail.error} retry={() => void detail.refetch()} />}
    {create.isError && <ErrorNotice error={create.error} />}
    {current && detail.data && <>
      <header className="workspace-panel">
        <div className="space-y-3 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-sm bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-800">
              <BookOpen aria-hidden="true" className="size-4" />{current.classCode}
            </span>
            <span className="text-xs font-semibold text-muted-foreground">{classLabels[current.state]}</span>
          </div>
          <h1 className="font-display text-2xl leading-tight font-bold tracking-tight sm:text-3xl">{current.courseName || current.courseCode || "Lớp học phần"}</h1>
          <p className="text-sm text-muted-foreground">{[current.courseCode, current.termLabel].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 border-t bg-slate-50/70 px-5 py-4 text-xs text-slate-600 sm:px-6">
          <span className="flex items-center gap-2"><Users aria-hidden="true" className="size-4" />{current.studentCount} sinh viên đăng ký</span>
          <span className="flex items-center gap-2"><CalendarDays aria-hidden="true" className="size-4" />{current.scheduleCount} buổi học</span>
          <span>{current.firstDate && current.lastDate ? `${formatSchoolDate(current.firstDate)} – ${formatSchoolDate(current.lastDate)}` : "Chưa có lịch học"}</span>
        </div>
      <div role="group" className="flex flex-wrap gap-2 border-t px-5 py-3 sm:px-6" aria-label="Chọn thông tin lớp"><Button variant={tab === "lessons" ? "default" : "outline"} className="min-h-11" aria-pressed={tab === "lessons"} onClick={() => setTab("lessons")}><CalendarDays aria-hidden="true" />Buổi học ({detail.data.schedules.length})</Button><Button variant={tab === "students" ? "default" : "outline"} className="min-h-11" aria-pressed={tab === "students"} onClick={() => setTab("students")}><Users aria-hidden="true" />Sinh viên ({detail.data.students.length})</Button></div>
      </header>
      {tab === "lessons" ? <ClassLessonCalendar key={id} lessons={detail.data.schedules} creating={create.isPending} creatingId={create.variables} onCreate={(scheduleId) => create.mutate(scheduleId)} /> : <section className="overflow-hidden workspace-panel"><div className="space-y-4 p-5"><div><h2 className="font-bold">Sinh viên đăng ký</h2><p className="mt-1 text-sm text-slate-600">Danh sách đăng ký hiện tại. Số buổi vắng dựa trên kết quả điểm danh đã ghi nhận của lớp.</p></div><div className="relative max-w-md"><label htmlFor="class-student-search" className="sr-only">Tìm sinh viên</label><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-500" /><Input id="class-student-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo tên, MSSV hoặc lớp" className="min-h-11 pl-9" /></div><p aria-live="polite" className="text-xs text-slate-500">Hiển thị {students.length} / {detail.data.students.length} sinh viên</p></div>{students.length ? <ul className="divide-y border-t">{students.map((student) => <li key={student.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div><p className="font-semibold">{student.name}</p><p className="text-sm text-slate-600">{student.mssv} · {student.className || "Chưa có lớp hành chính"}</p></div><div className="flex flex-wrap items-center gap-3"><span className="rounded-sm bg-slate-100 px-2 py-1 text-sm text-slate-700">Vắng {student.absenceCount}/{current.scheduleCount} buổi{formatAbsencePercentage(student.absenceCount, current.scheduleCount) ? ` · ${formatAbsencePercentage(student.absenceCount, current.scheduleCount)}` : ""}</span><AbsenceWarningBadge absenceCount={student.absenceCount} totalLessons={current.scheduleCount} /><Button variant="outline" className="min-h-11" onClick={(event) => { openerRef.current = event.currentTarget; setSelectedStudent(student.id); }}>Xem chi tiết<span className="sr-only"> {student.name}</span></Button></div></li>)}</ul> : <p className="border-t bg-slate-50 p-8 text-center text-sm text-slate-600">{detail.data.students.length ? "Không tìm thấy sinh viên phù hợp." : "Chưa có sinh viên đăng ký lớp học phần này."}</p>}</section>}
    </>}
    <Dialog open={selectedStudent !== null} onOpenChange={(open) => { if (!open) setSelectedStudent(null); }}>
      <DialogContent className="max-h-[calc(100dvh_-_2rem)] max-w-[calc(100%_-_2rem)] overflow-y-auto sm:max-w-3xl" onCloseAutoFocus={(event) => { if (openerRef.current?.isConnected) { event.preventDefault(); openerRef.current.focus(); } }}>
        <DialogHeader className="pr-8"><DialogTitle>Chi tiết sinh viên</DialogTitle><DialogDescription>Thông tin sinh viên và các buổi vắng trong lớp học phần.</DialogDescription></DialogHeader>
        {selectedStudent && <StudentAttendanceDetail key={selectedStudent} classId={id} studentId={selectedStudent} />}
      </DialogContent>
    </Dialog>
  </div>;
}
