import { useMemo, useState } from "react";

import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  MapPin,
  QrCode,
  RefreshCw,
  ScanFace,
  UserRound
} from "lucide-react";
import { Link } from "react-router-dom";

import { MonthCalendar } from "@/components/common/month-calendar";
import { ScheduleSummary } from "@/components/common/schedule-summary";
import { WeekStrip } from "@/components/common/week-strip";
import { Button } from "@/components/ui/button";

import { attendanceMessage, calendarDateKey, displayDate, todayInVietnam, useStudentSchedules } from "./student-data";
import type { StudentSchedule } from "./student-data";

export default function StudentSchedulePage() {
  const today = todayInVietnam();
  const [selectedDate, setSelectedDate] = useState(today);
  const [month, setMonth] = useState(() => new Date(`${today}T12:00:00`));
  const schedules = useStudentSchedules();
  const grouped = useMemo(() => {
    const groups = new Map<string, StudentSchedule[]>();
    for (const item of schedules.data ?? []) {
      const day = groups.get(item.date) ?? [];
      day.push(item);
      groups.set(item.date, day);
    }
    groups.forEach((items) => items.sort((a, b) => a.startTiet - b.startTiet));
    return groups;
  }, [schedules.data]);
  const eventCounts = useMemo(() => new Map([...grouped].map(([date, items]) => [date, items.length])), [grouped]);
  const selected = grouped.get(selectedDate) ?? [];
  const todayItems = grouped.get(today) ?? [];
  const nextDate = [...grouped.keys()].filter((date) => date > selectedDate).sort()[0];
  const metrics = [
    { label: "Buổi học hôm nay", count: todayItems.length, icon: CalendarDays },
    {
      label: "Đã điểm danh hôm nay",
      count: todayItems.filter((item) => item.attendanceStatus === "PRESENT" || item.attendanceStatus === "LATE")
        .length,
      icon: CheckCircle2
    },
    {
      label: "Buổi học trong tháng",
      count: schedules.data?.filter((item) => item.date.startsWith(calendarDateKey(month).slice(0, 7))).length ?? 0,
      icon: Clock3
    }
  ];
  return (
    <div className="space-y-6">
      <header className="page-heading flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="workspace-eyebrow">AFACE / MY CAMPUS</p>
          <h1 className="text-3xl font-bold">Lịch học của bạn</h1>
          <p className="mt-2 text-[13px] text-slate-500">Chủ động theo dõi lịch học, sẵn sàng cho mỗi buổi lên lớp.</p>
        </div>
        <Button variant="outline" disabled={schedules.isFetching} onClick={() => void schedules.refetch()}>
          <RefreshCw aria-hidden="true" className={schedules.isFetching ? "animate-spin" : ""} />
          Làm mới lịch
        </Button>
      </header>
      {schedules.isError && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          Không tải được lịch học.{" "}
          <button className="font-semibold underline" onClick={() => void schedules.refetch()}>
            Thử lại
          </button>
        </div>
      )}
      <ScheduleSummary metrics={metrics} loading={schedules.isPending || schedules.isError} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-labelledby="student-selected-day" className="workspace-panel">
          <div className="workspace-panel-heading flex-wrap">
            <div className="flex items-center gap-3">
              <span className="font-display grid h-12 w-12 place-items-center rounded-2xl bg-gold-100 text-xl font-bold text-gold-700">
                {selectedDate.slice(-2)}
              </span>
              <div>
                <h2 id="student-selected-day" className="text-sm font-semibold">
                  {selectedDate === today ? "Buổi học hôm nay" : "Lịch học trong ngày"}
                </h2>
                <p className="mt-1 text-xs capitalize text-slate-500">{displayDate(selectedDate)}</p>
              </div>
            </div>
            <span className="rounded-md bg-slate-50 px-2.5 py-1.5 text-xs text-slate-500">
              {schedules.isPending || schedules.isError ? "—" : selected.length} buổi học
            </span>
          </div>
          <WeekStrip
            selectedDate={selectedDate}
            today={today}
            eventCounts={eventCounts}
            onSelect={setSelectedDate}
            onMonthChange={setMonth}
          />
          {schedules.isPending ? (
            <p role="status" className="p-8 text-sm text-slate-500">
              Đang tải lịch học…
            </p>
          ) : !schedules.isError && selected.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-[22px] bg-gold-50 text-gold-700">
                <CalendarDays aria-hidden="true" strokeWidth={1.3} className="h-7 w-7" />
              </span>
              <h3 className="mt-4 text-sm font-semibold">Không có buổi học trong ngày này</h3>
              <p className="mt-2 text-xs text-slate-500">Chọn ngày có dấu chấm trên lịch để xem các lớp.</p>
              {nextDate && (
                <Button
                  variant="outline"
                  className="mt-5 text-xs"
                  onClick={() => {
                    setSelectedDate(nextDate);
                    setMonth(new Date(`${nextDate}T12:00:00`));
                  }}
                >
                  Xem buổi học kế tiếp
                  <ArrowRight aria-hidden="true" />
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y">
              {selected.map((item) => {
                const present = item.attendanceStatus === "PRESENT" || item.attendanceStatus === "LATE";
                return (
                  <article key={item.id} className="agenda-entry">
                    <div className="agenda-time">
                      <p className="text-base font-bold">{item.startTime?.slice(0, 5) || `T${item.startTiet}`}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.endTime?.slice(0, 5) || `T${item.endTiet}`}
                      </p>
                    </div>
                    <div className="agenda-detail">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-brand-50 px-2.5 py-1.5 text-xs font-medium text-primary">
                          <Clock3 aria-hidden="true" className="h-3.5 w-3.5" />
                          Tiết {item.startTiet}–{item.endTiet}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium ${present ? "bg-emerald-50 text-emerald-700" : item.attendanceStatus === "RETRY" ? "bg-amber-50 text-amber-700" : "bg-slate-50 text-slate-500"}`}
                        >
                          {present && <CheckCircle2 aria-hidden="true" className="h-3 w-3" />}
                          {attendanceMessage(item)}
                        </span>
                      </div>
                      <h3 className="font-display mt-4 text-lg font-bold tracking-tight text-slate-900">
                        {item.courseName || item.courseCode || "Buổi học"}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {item.classCode}
                        {item.courseCode ? ` · ${item.courseCode}` : ""}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
                        <span className="flex items-center gap-1.5">
                          <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-slate-500" />
                          {item.roomName || "Chưa có phòng"}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <UserRound aria-hidden="true" className="h-3.5 w-3.5 text-slate-500" />
                          {item.teacherName || "Chưa có giảng viên"}
                        </span>
                      </div>
                      {(item.date === today || item.attendanceAllowed) && (
                        <div className="mt-5 border-t pt-4">
                          <Button asChild variant={item.attendanceAllowed && !present ? "default" : "outline"}>
                            <Link to={`/student/attend?scheduleId=${encodeURIComponent(item.id)}`}>
                              <QrCode aria-hidden="true" />
                              {item.attendanceStatus === "RETRY"
                                ? "Điểm danh lại buổi này"
                                : present
                                  ? "Xem kết quả điểm danh"
                                  : "Xem điểm danh buổi này"}
                              <ArrowRight aria-hidden="true" />
                            </Link>
                          </Button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
        <aside className="space-y-4">
          <MonthCalendar
            month={month}
            selectedDate={selectedDate}
            today={today}
            eventCounts={eventCounts}
            onMonthChange={setMonth}
            onSelect={setSelectedDate}
          />
          <Link
            to="/student/face-enroll"
            className="workspace-quicklink flex items-center gap-3 rounded-[20px] border border-gold-400/30 bg-gold-100/60 p-5"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/75 text-gold-700">
              <ScanFace aria-hidden="true" className="h-5 w-5" />
            </span>
            <div className="flex-1">
              <p className="text-xs font-semibold">Hồ sơ khuôn mặt</p>
              <p className="mt-1 text-xs text-slate-500">Kiểm tra trước khi điểm danh</p>
            </div>
            <ArrowRight aria-hidden="true" className="h-4 w-4 text-slate-500" />
          </Link>
        </aside>
      </div>
    </div>
  );
}
export function Component() {
  return <StudentSchedulePage />;
}
