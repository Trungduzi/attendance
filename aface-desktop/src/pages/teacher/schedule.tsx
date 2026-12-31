import { NextLesson } from "@/components/common/next-lesson";
import { useMemo, useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock3,
  MapPin,
  QrCode,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { MonthCalendar } from "@/components/common/month-calendar";
import { PortalHero } from "@/components/common/portal-hero";
import { ScheduleSummary } from "@/components/common/schedule-summary";
import { WeekStrip } from "@/components/common/week-strip";
import { Button } from "@/components/ui/button";

import {
  calendarDateKey,
  formatSchoolDate,
  schoolToday,
  teacherApi,
  useTeacherSchedules,
} from "./teacher-data";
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
          : `/teacher/session/${session.sessionId}`,
      );
    },
  });
  const grouped = useMemo(() => {
    const groups = new Map<string, TeacherSchedule[]>();
    for (const item of schedules.data ?? []) {
      const day = groups.get(item.date) ?? [];
      day.push(item);
      groups.set(item.date, day);
    }
    groups.forEach((items) =>
      items.sort(
        (a, b) =>
          a.startTiet - b.startTiet || a.classCode.localeCompare(b.classCode),
      ),
    );
    return groups;
  }, [schedules.data]);
  const eventCounts = useMemo(
    () => new Map([...grouped].map(([date, items]) => [date, items.length])),
    [grouped],
  );
  const selected = grouped.get(selectedDate) ?? [];
  const todayItems = grouped.get(today) ?? [];
  const nextDate = [...grouped.keys()]
    .filter((date) => date > selectedDate)
    .sort()[0];
  const metrics = [
    { label: "Buổi dạy hôm nay", count: todayItems.length, icon: CalendarDays },
    {
      label: "Phiên đang mở",
      count: todayItems.filter((s) => s.sessionStatus === "OPEN").length,
      icon: QrCode,
    },
    {
      label: `Buổi dạy tháng ${month.getMonth() + 1}`,
      count:
        schedules.data?.filter((s) =>
          s.date.startsWith(calendarDateKey(month).slice(0, 7)),
        ).length ?? 0,
      icon: CalendarRange,
    },
  ];
  const changeWeek = (offset: number) => {
    const date = new Date(`${selectedDate}T12:00:00`);
    date.setDate(date.getDate() + 7 * offset);
    setSelectedDate(calendarDateKey(date));
    setMonth(date);
  };
  return (
    <div className="workspace-page">
      <div className="workspace-overview">
        <PortalHero
          title="Lịch giảng dạy"
          eyebrow={new Date(`${today}T12:00:00`).toLocaleDateString("vi-VN", {
            dateStyle: "full",
          })}
          description="Tra lịch dạy, mở điểm danh và xem kết quả từng buổi học."
          actions={
            <Button asChild variant="outline">
              <Link to="/teacher/reports">
                <ClipboardList aria-hidden="true" />
                Kết quả điểm danh
              </Link>
            </Button>
          }
        />
        <ScheduleSummary
          metrics={metrics}
          loading={schedules.isPending || schedules.isError}
          ariaLabel="Tổng quan giảng dạy"
        />
        {!schedules.isError && schedules.data && (
          <NextLesson items={schedules.data} teacher />
        )}
      </div>
      {schedules.isError && (
        <ErrorNotice
          error={schedules.error}
          retry={() => void schedules.refetch()}
        />
      )}
      {create.isError && <ErrorNotice error={create.error} />}
      <div className="workspace-columns">
        <section aria-labelledby="selected-day" className="workspace-panel">
          <div className="workspace-panel-heading flex-wrap">
            <div>
              <h2
                id="selected-day"
                className="font-display text-lg font-bold tracking-tight"
              >
                {selectedDate === today
                  ? "Lịch dạy hôm nay"
                  : "Lịch dạy trong ngày"}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {formatSchoolDate(selectedDate)} ·{" "}
                {schedules.isPending || schedules.isError
                  ? "—"
                  : selected.length}{" "}
                buổi học
                <span className="sr-only sm:not-sr-only"> · Giờ Việt Nam</span>
              </p>
            </div>
            <div className="flex divide-x rounded-lg border bg-white [&>button:first-child]:rounded-r-none [&>button:last-child]:rounded-l-none">
              <Button
                size="icon"
                variant="ghost"
                aria-label="Tuần trước"
                onClick={() => changeWeek(-1)}
              >
                <ChevronLeft aria-hidden="true" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label="Tuần sau"
                onClick={() => changeWeek(1)}
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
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
            <div className="px-4 py-8 text-center sm:py-10">
              <CalendarRange
                aria-hidden="true"
                strokeWidth={1.5}
                className="mx-auto size-6 text-muted-foreground"
              />
              <h3 className="mt-4 font-display font-bold">
                {grouped.size
                  ? "Không có buổi dạy trong ngày này"
                  : "Chưa có lịch giảng dạy"}
              </h3>
              <p className="mt-2 text-xs leading-5 text-slate-500">
                {grouped.size
                  ? "Chọn ngày có dấu chấm trên lịch để xem buổi học."
                  : "Lịch sẽ xuất hiện khi phòng Đào tạo phân công buổi dạy."}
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
                    <p className="text-base font-bold">
                      {item.startTime?.slice(0, 5) || `T${item.startTiet}`}
                    </p>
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
                      {item.sessionStatus === "OPEN" &&
                      !item.attendanceAllowed ? (
                        <span className="text-xs font-medium text-amber-700">
                          Hết thời gian điểm danh · Chưa kết thúc
                        </span>
                      ) : item.sessionStatus ? (
                        <SessionBadge status={item.sessionStatus} />
                      ) : (
                        <span className="text-xs text-slate-500">
                          {item.date < today
                            ? "Chưa ghi nhận điểm danh"
                            : "Chưa mở điểm danh"}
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
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
                      <span className="flex items-center gap-1.5">
                        <MapPin
                          aria-hidden="true"
                          className="h-3.5 w-3.5 text-slate-500"
                        />
                        {item.roomName || "Chưa có phòng"}
                      </span>
                    </div>
                    <div className="mt-4 flex flex-col items-start gap-2">
                      {item.sessionId ? (
                        <Button
                          asChild
                          variant={
                            item.sessionStatus === "CLOSED"
                              ? "outline"
                              : "default"
                          }
                        >
                          <Link
                            to={
                              item.sessionStatus === "CLOSED"
                                ? `/teacher/reports?sessionId=${item.sessionId}`
                                : `/teacher/session/${item.sessionId}`
                            }
                          >
                            {item.sessionStatus === "CLOSED"
                              ? "Xem kết quả"
                              : "Xem phiên điểm danh"}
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
                            {create.isPending && create.variables === item.id
                              ? "Đang mở…"
                              : "Bắt đầu điểm danh"}
                          </Button>
                          {!item.canManualOpen && (
                            <p className="text-xs leading-5 text-slate-500">
                              Chưa đến thời gian mở hoặc chưa được cho phép. Hệ
                              thống tự mở trước giờ học 30 phút.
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
                to="/teacher/classes"
                className="workspace-quicklink flex items-center gap-3 px-4 py-3"
              >
                <BookOpen
                  aria-hidden="true"
                  className="size-5 shrink-0 text-primary"
                />
                <div className="flex-1">
                  <p className="text-sm font-semibold">Lớp học phần của bạn</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Danh sách lớp và sinh viên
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
