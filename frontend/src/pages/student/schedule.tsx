import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, MapPin, QrCode, RefreshCw, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { attendanceMessage, calendarDateKey, displayDate, todayInVietnam, useStudentSchedules } from "./student-data";
import type { StudentSchedule } from "./student-data";

export default function StudentSchedulePage() {
  const today = todayInVietnam();
  const [selectedDate, setSelectedDate] = useState(today);
  const [month, setMonth] = useState(() => new Date(`${today}T12:00:00`));
  const schedules = useStudentSchedules();
  const grouped = useMemo(() => {
    const result = new Map<string, StudentSchedule[]>();
    for (const item of schedules.data ?? []) {
      const day = result.get(item.date) ?? [];
      day.push(item);
      result.set(item.date, day);
    }
    result.forEach((items) => items.sort((a, b) => a.startTiet - b.startTiet));
    return result;
  }, [schedules.data]);
  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1, 12);
    const start = new Date(first);
    start.setDate(first.getDate() - ((first.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, i) => { const date = new Date(start); date.setDate(start.getDate() + i); return date; });
  }, [month]);
  const selected = grouped.get(selectedDate) ?? [];
  return <div className="mx-auto max-w-6xl space-y-6">
    <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[.14em] text-sky-700">Không gian sinh viên</p><h1 className="mt-1 font-serif text-3xl font-semibold">Lịch học của bạn</h1><p className="mt-2 text-sm text-slate-600">Chọn ngày và buổi học để xem thông tin hoặc điểm danh.</p></div><Button variant="outline" className="min-h-11" disabled={schedules.isFetching} onClick={() => void schedules.refetch()}><RefreshCw aria-hidden="true" />{schedules.isFetching ? "Đang tải…" : "Làm mới lịch"}</Button></header>
    {schedules.isError && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">Không tải được lịch học. <button className="font-semibold underline" onClick={() => void schedules.refetch()}>Thử lại</button></div>}
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3 sm:p-5" aria-label="Lịch học theo tháng">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold capitalize">{month.toLocaleDateString("vi-VN", { month: "long", year: "numeric" })}</h2><div className="flex items-center gap-1"><Button variant="ghost" className="min-h-11" onClick={() => { setMonth(new Date(`${today}T12:00:00`)); setSelectedDate(today); }}>Hôm nay</Button><Button variant="outline" size="icon" className="h-11 w-11" aria-label="Tháng trước" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1, 12))}><ChevronLeft aria-hidden="true" /></Button><Button variant="outline" size="icon" className="h-11 w-11" aria-label="Tháng sau" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1, 12))}><ChevronRight aria-hidden="true" /></Button></div></div>
        <div className="grid grid-cols-7 gap-y-1">{["T2","T3","T4","T5","T6","T7","CN"].map((day) => <div key={day} className="py-2 text-center text-xs font-semibold text-slate-500">{day}</div>)}{cells.map((date) => { const key = calendarDateKey(date); const count = grouped.get(key)?.length ?? 0; const active = key === selectedDate; return <button key={key} aria-label={`${displayDate(key)}, ${count} buổi học`} aria-pressed={active} aria-current={key === today ? "date" : undefined} onClick={() => setSelectedDate(key)} className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border transition-colors sm:min-h-16 ${active ? "border-slate-900 bg-slate-900 text-white" : key === today ? "border-sky-600 bg-sky-50 text-sky-900" : "border-transparent hover:bg-slate-100"} ${!active && date.getMonth() !== month.getMonth() ? "text-slate-400" : ""}`}><span className="text-sm font-semibold">{date.getDate()}</span><span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${count ? active ? "bg-white" : "bg-sky-600" : "bg-transparent"}`} /></button>; })}</div>
        <p className="mt-4 border-t pt-4 text-xs text-slate-600"><span aria-hidden="true" className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-sky-600" />Ngày có buổi học · Chọn ngày để xem các lớp.</p>
      </section>
      <section className="min-w-0 space-y-4" aria-labelledby="student-selected-day"><div className="flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky-100 text-sky-800"><CalendarDays aria-hidden="true" className="h-5 w-5" /></span><div><h2 id="student-selected-day" className="font-bold">{selectedDate === today ? "Buổi học hôm nay" : "Buổi học đã chọn"}</h2><p className="text-sm capitalize text-slate-600">{displayDate(selectedDate)}</p></div></div>
        {schedules.isPending ? <p role="status" className="rounded-2xl border bg-white p-6 text-sm text-slate-600">Đang tải lịch học…</p> : !schedules.isError && selected.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center"><h3 className="font-semibold">Không có buổi học trong ngày này</h3><p className="mt-1 text-sm text-slate-600">Chọn ngày có dấu chấm để xem lịch.</p></div> : selected.map((item) => <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-bold text-sky-800">Tiết {item.startTiet}–{item.endTiet}</span><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{attendanceMessage(item)}</span></div>
          <h3 className="mt-3 text-lg font-bold">{item.courseName || item.courseCode || "Buổi học"}</h3><p className="mt-1 text-sm text-slate-600">{item.classCode}{item.courseCode ? ` · ${item.courseCode}` : ""}</p>
          <div className="mt-4 space-y-2 text-sm text-slate-600"><p className="flex items-center gap-2"><Clock3 aria-hidden="true" className="h-4 w-4 text-sky-700" />{item.startTime && item.endTime ? `${item.startTime.slice(0,5)}–${item.endTime.slice(0,5)}` : "Chưa có giờ học"}</p><p className="flex items-center gap-2"><MapPin aria-hidden="true" className="h-4 w-4 text-sky-700" />{item.roomName || "Chưa có phòng"}</p><p className="flex items-center gap-2"><UserRound aria-hidden="true" className="h-4 w-4 text-sky-700" />{item.teacherName || "Chưa có giảng viên"}</p></div>
          {item.date === today && <Button asChild variant={item.attendanceAllowed ? "default" : "outline"} className="mt-5 min-h-11 w-full"><Link to={`/student/attend?scheduleId=${encodeURIComponent(item.id)}`}><QrCode aria-hidden="true" />{item.attendanceStatus === "RETRY" ? "Điểm danh lại buổi này" : "Xem điểm danh buổi này"}</Link></Button>}
        </article>)}
      </section>
    </div>
  </div>;
}
export function Component() { return <StudentSchedulePage />; }
