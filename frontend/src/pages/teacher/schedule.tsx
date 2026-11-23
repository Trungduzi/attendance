import { useMemo, useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, ClipboardList, Clock3, MapPin, QrCode } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { MonthCalendar } from "@/components/common/month-calendar";
import { ScheduleSummary } from "@/components/common/schedule-summary";
import { WeekStrip } from "@/components/common/week-strip";
import { Button } from "@/components/ui/button";

import { calendarDateKey, formatSchoolDate, schoolToday, teacherApi, useTeacherSchedules } from "./teacher-data";
import type { TeacherSchedule } from "./teacher-data";
import { ErrorNotice, SessionBadge } from "./teacher-ui";

export default function TeacherSchedulePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const schedules = useTeacherSchedules();
  const today = schoolToday();
  const [selectedDate, setSelectedDate] = useState(today);
  const [month, setMonth] = useState(() => new Date(`${today}T12:00:00`));
  const create = useMutation({
    mutationFn: teacherApi.create,
    onSuccess: (session) => {
      void queryClient.invalidateQueries({ queryKey: ["teacher"] });
      navigate(
        session.status === "CLOSED"
          ? `/teacher/reports?sessionId=${session.sessionId}`
          : `/teacher/session/${session.sessionId}`
      );
    }
  });
  const grouped = useMemo(() => {
    const groups = new Map<string, TeacherSchedule[]>();
    for (const item of schedules.data ?? []) {
      const day = groups.get(item.date) ?? [];
      day.push(item);
      groups.set(item.date, day);
    }
    groups.forEach((items) =>
      items.sort((a, b) => a.startTiet - b.startTiet || a.classCode.localeCompare(b.classCode))
    );
    return groups;
  }, [schedules.data]);
  const eventCounts = useMemo(() => new Map([...grouped].map(([date, items]) => [date, items.length])), [grouped]);
  const selected = grouped.get(selectedDate) ?? [];
  const todayItems = grouped.get(today) ?? [];
  const nextDate = [...grouped.keys()].filter((date) => date > selectedDate).sort()[0];
  const metrics = [
    { label: "Buổi dạy hôm nay", count: todayItems.length, icon: CalendarDays },
    { label: "Đang điểm danh", count: todayItems.filter((s) => s.sessionStatus === "OPEN").length, icon: QrCode },
    {
      label: "Buổi dạy trong tháng",
      count: schedules.data?.filter((s) => s.date.startsWith(calendarDateKey(month).slice(0, 7))).length ?? 0,
      icon: ClipboardList
    }
  ];
  return (
    <div className="space-y-6">
      <header className="page-heading flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="workspace-eyebrow">AFACE / TEACHING SPACE</p>
          <h1 className="text-3xl font-bold">Lịch giảng dạy</h1>
          <p className="mt-2 text-[13px] text-slate-500">Theo dõi lịch dạy và quản lý điểm danh theo từng buổi học.</p>
        </div>
        <Button asChild variant="outline">
          <Link to="/teacher/reports">
            <ClipboardList aria-hidden="true" />
            Kết quả điểm danh
          </Link>
        </Button>
      </header>
      {schedules.isError && <ErrorNotice error={schedules.error} retry={() => void schedules.refetch()} />}
      {create.isError && <ErrorNotice error={create.error} />}
      <ScheduleSummary metrics={metrics} loading={schedules.isPending || schedules.isError} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-labelledby="selected-day" className="workspace-panel">
          <div className="workspace-panel-heading flex-wrap">
            <div className="flex items-center gap-3">
              <span className="font-display grid h-12 w-12 place-items-center rounded-2xl bg-gold-100 text-xl font-bold text-gold-700">
                {selectedDate.slice(-2)}
              </span>
              <div>
                <h2 id="selected-day" className="text-sm font-semibold">
                  {selectedDate === today ? "Buổi dạy hôm nay" : "Lịch dạy trong ngày"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">{formatSchoolDate(selectedDate)} · Giờ Việt Nam</p>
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
              Đang tải lịch giảng dạy…
            </p>
          ) : !schedules.isError && selected.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-[22px] bg-gold-50 text-gold-700">
                <CalendarDays aria-hidden="true" strokeWidth={1.3} className="h-7 w-7" />
              </span>
              <h3 className="mt-4 text-sm font-semibold">Không có buổi dạy trong ngày này</h3>
              <p className="mt-2 text-xs text-slate-500">Chọn ngày có dấu chấm trên lịch để xem buổi học.</p>
              {nextDate && (
                <Button
                  variant="outline"
                  className="mt-5 text-xs"
                  onClick={() => {
                    setSelectedDate(nextDate);
                    setMonth(new Date(`${nextDate}T12:00:00`));
                  }}
                >
                  Xem buổi dạy kế tiếp
                  <ArrowRight aria-hidden="true" />
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y">
              {selected.map((item) => (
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
                      {item.sessionStatus === "OPEN" && !item.attendanceAllowed ? (
                        <span className="text-xs font-medium text-amber-700">
                          Hết thời gian điểm danh · Chưa kết thúc
                        </span>
                      ) : item.sessionStatus ? (
                        <SessionBadge status={item.sessionStatus} />
                      ) : (
                        <span className="text-xs text-slate-500">
                          {item.date < today ? "Chưa ghi nhận điểm danh" : "Chưa mở điểm danh"}
                        </span>
                      )}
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
                    </div>
                    <div className="mt-5 flex flex-col items-start gap-2 border-t pt-4">
                      {item.sessionId ? (
                        <Button asChild variant={item.sessionStatus === "CLOSED" ? "outline" : "default"}>
                          <Link
                            to={
                              item.sessionStatus === "CLOSED"
                                ? `/teacher/reports?sessionId=${item.sessionId}`
                                : `/teacher/session/${item.sessionId}`
                            }
                          >
                            {item.sessionStatus === "CLOSED" ? "Xem kết quả" : "Xem phiên điểm danh"}
                            <ArrowRight aria-hidden="true" />
                          </Link>
                        </Button>
                      ) : (
                        <>
                          <Button
                            disabled={create.isPending || !item.canManualOpen}
                            onClick={() => create.mutate(item.id)}
                          >
                            <QrCode aria-hidden="true" />
                            {create.isPending && create.variables === item.id ? "Đang mở…" : "Bắt đầu điểm danh"}
                          </Button>
                          {!item.canManualOpen && (
                            <p className="text-xs leading-5 text-slate-500">
                              Chưa đến thời gian mở hoặc chưa được cho phép. Hệ thống tự mở trước giờ học 30 phút.
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </article>
              ))}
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
            to="/teacher/classes"
            className="workspace-quicklink flex items-center gap-3 rounded-[20px] border border-gold-400/30 bg-gold-100/60 p-5"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/75 text-gold-700">
              <ClipboardList aria-hidden="true" className="h-5 w-5" />
            </span>
            <div className="flex-1">
              <p className="text-xs font-semibold">Lớp học phần của bạn</p>
              <p className="mt-1 text-xs text-slate-500">Danh sách lớp và sinh viên</p>
            </div>
            <ArrowRight aria-hidden="true" className="h-4 w-4 text-slate-500" />
          </Link>
        </aside>
      </div>
    </div>
  );
}
