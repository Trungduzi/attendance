import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  MapPin,
  QrCode,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { calendarDateKey, formatSchoolDate, schoolToday } from "./teacher-data";
import type { TeacherSchedule } from "./teacher-data";
import { SessionBadge } from "./teacher-ui";

interface Props {
  lessons: TeacherSchedule[];
  creating: boolean;
  creatingId?: string;
  onCreate: (scheduleId: string) => void;
}

export function ClassLessonCalendar({
  lessons,
  creating,
  creatingId,
  onCreate,
}: Props) {
  const today = schoolToday();
  const dates = lessons
    .map((lesson) => lesson.date)
    .filter(Boolean)
    .sort();
  const initial = dates.includes(today)
    ? today
    : ([...dates].reverse().find((date) => date < today) ?? dates[0] ?? today);
  const [selectedDate, setSelectedDate] = useState(initial);
  const [month, setMonth] = useState(() => new Date(`${initial}T12:00:00`));
  const grouped = useMemo(() => {
    const groups = new Map<string, TeacherSchedule[]>();
    for (const lesson of lessons) {
      if (!lesson.date) continue;
      const day = groups.get(lesson.date) ?? [];
      day.push(lesson);
      groups.set(lesson.date, day);
    }
    groups.forEach((day) =>
      day.sort((a, b) => (a.startTiet ?? 0) - (b.startTiet ?? 0)),
    );
    return groups;
  }, [lessons]);
  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1, 12);
    const start = new Date(first);
    start.setDate(first.getDate() - ((first.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return date;
    });
  }, [month]);
  const selected = grouped.get(selectedDate) ?? [];
  const undated = lessons.filter((lesson) => !lesson.date).length;
  const changeMonth = (offset: number) => {
    const next = new Date(
      month.getFullYear(),
      month.getMonth() + offset,
      1,
      12,
    );
    const prefix = calendarDateKey(next).slice(0, 7);
    const firstLesson = [...grouped.keys()]
      .filter((date) => date.startsWith(prefix))
      .sort()[0];
    setMonth(next);
    setSelectedDate(firstLesson ?? calendarDateKey(next));
  };

  return (
    <section className="workspace-panel" aria-label="Lịch các buổi học của lớp">
      <div className="border-b px-4 py-4 sm:px-5">
        <h2 className="font-display text-base font-bold">Các buổi học</h2>
        <p className="mt-1 text-sm text-slate-600">
          Chọn ngày có buổi học để xem thông tin và điểm danh.
        </p>
      </div>
      <div className="grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section
          className="min-w-0 border-b p-3 sm:p-5 xl:border-b-0 xl:border-r"
          aria-label="Lịch theo tháng"
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold capitalize" aria-live="polite">
              {month.toLocaleDateString("vi-VN", {
                month: "long",
                year: "numeric",
              })}
            </h3>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                className="min-h-11"
                onClick={() => {
                  setSelectedDate(today);
                  setMonth(new Date(`${today}T12:00:00`));
                }}
              >
                Hôm nay
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-11 w-11"
                aria-label="Tháng trước"
                onClick={() => changeMonth(-1)}
              >
                <ChevronLeft aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-11 w-11"
                aria-label="Tháng sau"
                onClick={() => changeMonth(1)}
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-y-1">
            {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((day) => (
              <div
                key={day}
                className="py-2 text-center text-xs font-semibold text-slate-500"
              >
                {day}
              </div>
            ))}
            {cells.map((date) => {
              const key = calendarDateKey(date);
              const count = grouped.get(key)?.length ?? 0;
              const active = key === selectedDate;
              return (
                <button
                  key={key}
                  aria-label={`${formatSchoolDate(key)}, ${count} buổi học`}
                  aria-pressed={active}
                  aria-current={key === today ? "date" : undefined}
                  onClick={() => {
                    setSelectedDate(key);
                    if (
                      date.getMonth() !== month.getMonth() ||
                      date.getFullYear() !== month.getFullYear()
                    )
                      setMonth(
                        new Date(date.getFullYear(), date.getMonth(), 1, 12),
                      );
                  }}
                  className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border transition-colors sm:min-h-16 ${active ? "border-primary bg-primary text-white" : key === today ? "border-brand-600 bg-brand-50 text-brand-900" : "border-transparent hover:bg-slate-100"} ${!active && date.getMonth() !== month.getMonth() ? "text-slate-400" : ""}`}
                >
                  <span className="text-sm font-semibold">
                    {date.getDate()}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${count ? (active ? "bg-white" : "bg-brand-600") : "bg-transparent"}`}
                  />
                </button>
              );
            })}
          </div>
          <p className="mt-4 border-t pt-4 text-xs text-slate-600">
            <span
              aria-hidden="true"
              className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-brand-600"
            />
            Ngày có buổi học của lớp này.
          </p>
        </section>
        <section
          className="min-w-0 divide-y"
          aria-labelledby="class-selected-day"
        >
          <div className="flex items-center gap-3 px-4 py-4 sm:px-5">
            <CalendarDays
              aria-hidden="true"
              className="size-5 shrink-0 text-primary"
            />
            <div>
              <h3 id="class-selected-day" className="font-bold">
                {selectedDate === today
                  ? "Buổi học hôm nay"
                  : `Buổi học ngày ${formatSchoolDate(selectedDate)}`}
              </h3>
              <p className="text-sm text-slate-600">
                {formatSchoolDate(selectedDate)} · Giờ Việt Nam
              </p>
            </div>
          </div>
          {selected.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="font-semibold">Không có buổi học trong ngày này</p>
              <p className="mt-1 text-sm text-slate-600">
                Chọn ngày có dấu chấm trên lịch để xem buổi học.
              </p>
            </div>
          ) : (
            selected.map((lesson) => (
              <article key={lesson.id} className="px-4 py-4 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h4 className="font-bold text-brand-800">
                    Tiết {lesson.startTiet}–{lesson.endTiet}
                  </h4>
                  {lesson.sessionStatus === "OPEN" &&
                  !lesson.attendanceAllowed ? (
                    <span className="rounded-sm bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800">
                      Hết thời gian · Chưa kết thúc
                    </span>
                  ) : lesson.sessionStatus ? (
                    <SessionBadge status={lesson.sessionStatus} />
                  ) : (
                    <span className="text-xs text-slate-500">
                      Chưa có phiên điểm danh
                    </span>
                  )}
                </div>
                <p className="mt-3 text-sm text-slate-600">
                  {lesson.startTime && lesson.endTime
                    ? `${lesson.startTime.slice(0, 5)}–${lesson.endTime.slice(0, 5)} · `
                    : ""}
                  <MapPin aria-hidden="true" className="inline h-4 w-4" />{" "}
                  {lesson.roomName || "Chưa có phòng"}
                </p>
                <div className="mt-5 border-t pt-4">
                  {lesson.sessionId ? (
                    <Button
                      asChild
                      variant="outline"
                      className="min-h-11 w-full"
                    >
                      <Link
                        to={
                          lesson.sessionStatus === "CLOSED"
                            ? `/teacher/reports?sessionId=${lesson.sessionId}`
                            : `/teacher/session/${lesson.sessionId}`
                        }
                      >
                        <ClipboardList aria-hidden="true" />
                        {lesson.sessionStatus === "CLOSED"
                          ? "Xem kết quả"
                          : "Xem phiên"}
                      </Link>
                    </Button>
                  ) : lesson.date === today ? (
                    <>
                      <Button
                        className="min-h-11 w-full"
                        disabled={creating || !lesson.canManualOpen}
                        onClick={() => onCreate(lesson.id)}
                      >
                        <QrCode aria-hidden="true" />
                        {creating && creatingId === lesson.id
                          ? "Đang mở…"
                          : "Mở điểm danh"}
                      </Button>
                      {!lesson.canManualOpen && (
                        <p className="mt-2 text-xs text-slate-500">
                          Hệ thống tự mở trước giờ học 30 phút; mở sớm cần được
                          quản trị viên cho phép.
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-sm text-slate-500">
                      {lesson.date < today
                        ? "Buổi này chưa có kết quả điểm danh."
                        : "Hệ thống tự mở trước giờ học 30 phút."}
                    </p>
                  )}
                </div>
              </article>
            ))
          )}
        </section>
      </div>
      {undated > 0 && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Có {undated} buổi chưa có ngày học nên không hiển thị trên lịch. Vui
          lòng liên hệ phòng Đào tạo.
        </p>
      )}
    </section>
  );
}
