import { NextLesson } from "@/components/common/next-lesson";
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
  UserRound,
} from "lucide-react";
import { Link } from "react-router-dom";

import { MonthCalendar } from "@/components/common/month-calendar";
import { PortalHero } from "@/components/common/portal-hero";
import { ScheduleSummary } from "@/components/common/schedule-summary";
import { WeekStrip } from "@/components/common/week-strip";
import { Button } from "@/components/ui/button";

import {
  attendanceMessage,
  calendarDateKey,
  canAttend,
  displayDate,
  todayInVietnam,
  useStudentSchedules,
} from "./student-data";
import type { StudentSchedule } from "./student-data";
import "./student.css";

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
  const eventCounts = useMemo(
    () => new Map([...grouped].map(([date, items]) => [date, items.length])),
    [grouped],
  );
  const selected = grouped.get(selectedDate) ?? [];
  const todayItems = grouped.get(today) ?? [];
  const openLesson = todayItems.find(canAttend);
  const nextDate = [...grouped.keys()]
    .filter((date) => date > selectedDate)
    .sort()[0];
  const metrics = [
    { label: "Buổi học hôm nay", count: todayItems.length, icon: CalendarDays },
    {
      label: "Đã điểm danh hôm nay",
      count: todayItems.filter(
        (item) =>
          item.attendanceStatus === "PRESENT" ||
          item.attendanceStatus === "LATE",
      ).length,
      icon: CheckCircle2,
    },
    {
      label: "Buổi học trong tháng",
      count:
        schedules.data?.filter((item) =>
          item.date.startsWith(calendarDateKey(month).slice(0, 7)),
        ).length ?? 0,
      icon: Clock3,
    },
  ];
  return (
    <div className="workspace-page">
      <div className="workspace-overview">
        <PortalHero
          eyebrow={displayDate(today)}
          title="Lịch học của bạn"
          description={
            openLesson
              ? `${openLesson.courseName || openLesson.courseCode || openLesson.classCode} đang mở điểm danh.`
              : "Xem lịch lên lớp, phòng học và kết quả điểm danh của từng buổi."
          }
          actions={
            <>
              {openLesson && (
                <Button asChild>
                  <Link
                    to={`/student/attend?scheduleId=${encodeURIComponent(openLesson.id)}`}
                  >
                    <QrCode aria-hidden="true" />
                    Điểm danh ngay
                  </Link>
                </Button>
              )}
              <Button
                variant="outline"
                disabled={schedules.isFetching}
                onClick={() => void schedules.refetch()}
              >
                <RefreshCw
                  aria-hidden="true"
                  className={schedules.isFetching ? "animate-spin" : ""}
                />
                Làm mới lịch
              </Button>
            </>
          }
        />
        <ScheduleSummary
          metrics={metrics}
          loading={schedules.isPending || schedules.isError}
        />
        {!schedules.isError && schedules.data && (
          <NextLesson items={schedules.data} />
        )}
      </div>
      {schedules.isError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          Không tải được lịch học.{" "}
          <button
            className="font-semibold underline"
            onClick={() => void schedules.refetch()}
          >
            Thử lại
          </button>
        </div>
      )}
      <div className="workspace-columns">
        <section
          aria-labelledby="student-selected-day"
          className="workspace-panel"
        >
          <div className="workspace-panel-heading flex-wrap">
            <div className="flex items-center gap-3">
              <span className="student-date-tile" aria-hidden="true">
                <small>THG {Number(selectedDate.slice(5, 7))}</small>
                <strong>{selectedDate.slice(-2)}</strong>
              </span>
              <div>
                <h2
                  id="student-selected-day"
                  className="font-display text-base font-bold"
                >
                  {selectedDate === today
                    ? "Buổi học hôm nay"
                    : "Lịch học trong ngày"}
                </h2>
                <p className="mt-1 text-xs capitalize text-slate-500">
                  {displayDate(selectedDate)}
                </p>
              </div>
            </div>
            <span className="text-xs font-medium text-muted-foreground">
              {schedules.isPending || schedules.isError ? "—" : selected.length}{" "}
              buổi học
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
              <CalendarDays
                aria-hidden="true"
                strokeWidth={1.5}
                className="mx-auto size-7 text-gold-700"
              />
              <h3 className="mt-4 text-sm font-semibold">
                Không có buổi học trong ngày này
              </h3>
              <p className="mt-2 text-xs text-slate-500">
                Chọn ngày có dấu chấm trên lịch để xem các lớp.
              </p>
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
                const present =
                  item.attendanceStatus === "PRESENT" ||
                  item.attendanceStatus === "LATE";
                return (
                  <article key={item.id} className="agenda-entry">
                    <div className="agenda-time">
                      <p className="text-base font-bold">
                        {item.startTime?.slice(0, 5) || `T${item.startTiet}`}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.endTime?.slice(0, 5) || `T${item.endTiet}`}
                      </p>
                    </div>
                    <div className="agenda-detail student-agenda-detail">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                          <Clock3 aria-hidden="true" className="h-3.5 w-3.5" />
                          Tiết {item.startTiet}–{item.endTiet}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-sm px-2 py-1 text-xs font-medium ${present || canAttend(item) ? "bg-emerald-50 text-emerald-800" : item.attendanceStatus === "RETRY" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"}`}
                        >
                          {present && (
                            <CheckCircle2
                              aria-hidden="true"
                              className="h-3 w-3"
                            />
                          )}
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
                          <MapPin
                            aria-hidden="true"
                            className="h-3.5 w-3.5 text-slate-500"
                          />
                          {item.roomName || "Chưa có phòng"}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <UserRound
                            aria-hidden="true"
                            className="h-3.5 w-3.5 text-slate-500"
                          />
                          {item.teacherName || "Chưa có giảng viên"}
                        </span>
                      </div>
                      {(item.date === today || item.attendanceAllowed) && (
                        <div className="mt-5 border-t pt-4">
                          <Button
                            asChild
                            variant={
                              item.attendanceAllowed && !present
                                ? "default"
                                : "outline"
                            }
                          >
                            <Link
                              to={`/student/attend?scheduleId=${encodeURIComponent(item.id)}`}
                            >
                              <QrCode aria-hidden="true" />
                              {item.attendanceStatus === "RETRY"
                                ? "Điểm danh lại buổi này"
                                : present
                                  ? "Xem kết quả điểm danh"
                                  : canAttend(item)
                                    ? "Điểm danh ngay"
                                    : "Xem trạng thái"}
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
        <aside className="min-w-0">
          <MonthCalendar
            month={month}
            selectedDate={selectedDate}
            today={today}
            eventCounts={eventCounts}
            onMonthChange={setMonth}
            onSelect={setSelectedDate}
            footer={
              <Link
                to="/student/face-enroll"
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-brand-50 sm:px-5"
              >
                <ScanFace
                  aria-hidden="true"
                  className="size-5 shrink-0 text-primary"
                />
                <div className="flex-1">
                  <p className="text-sm font-semibold">Hồ sơ khuôn mặt</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Kiểm tra trước khi điểm danh
                  </p>
                </div>
                <ArrowRight
                  aria-hidden="true"
                  className="h-4 w-4 text-slate-500"
                />
              </Link>
            }
          />
        </aside>
      </div>
    </div>
  );
}
export function Component() {
  return <StudentSchedulePage />;
}
