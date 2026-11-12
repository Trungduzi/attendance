import { useMemo, useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, ChevronLeft, ChevronRight, ClipboardList, MapPin, QrCode } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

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
    const result = new Map<string, TeacherSchedule[]>();
    for (const item of schedules.data ?? []) {
      const day = result.get(item.date) ?? [];
      day.push(item);
      result.set(item.date, day);
    }
    result.forEach((items) =>
      items.sort((a, b) => a.startTiet - b.startTiet || a.classCode.localeCompare(b.classCode))
    );
    return result;
  }, [schedules.data]);
  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1, 12);
    const start = new Date(first);
    start.setDate(first.getDate() - ((first.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, i) => {
      const date = new Date(start);
      date.setDate(start.getDate() + i);
      return date;
    });
  }, [month]);
  const selected = grouped.get(selectedDate) ?? [];
  const todayItems = grouped.get(today) ?? [];
  const activeCount = schedules.data?.filter((item) => item.sessionStatus === "OPEN" && item.date === today).length ?? 0;
  const goToday = () => {
    setMonth(new Date(`${today}T12:00:00`));
    setSelectedDate(today);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.14em] text-sky-700">Không gian giảng viên</p>
          <h1 className="mt-1 font-serif text-3xl font-semibold">Lịch giảng dạy</h1>
          <p className="mt-2 text-sm text-slate-600">Chọn ngày, kiểm tra buổi học rồi bắt đầu điểm danh.</p>
        </div>
        <Button asChild variant="outline" className="min-h-11">
          <Link to="/teacher/reports">
            <ClipboardList aria-hidden="true" />
            Kết quả điểm danh
          </Link>
        </Button>
      </div>
      {schedules.isError && <ErrorNotice error={schedules.error} retry={() => void schedules.refetch()} />}
      {create.isError && <ErrorNotice error={create.error} />}
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Buổi dạy hôm nay", count: todayItems.length },
          { label: "Buổi đang điểm danh", count: activeCount },
          {
            label: "Buổi trong tháng",
            count:
              schedules.data?.filter((item) => item.date.startsWith(calendarDateKey(month).slice(0, 7))).length ?? 0
          }
        ].map((item) => (
          <div
            key={item.label}
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-4"
          >
            <span className="text-sm text-slate-600">{item.label}</span>
            <span className="text-2xl font-bold tabular-nums">
              {schedules.isPending || schedules.isError ? "—" : item.count}
            </span>
          </div>
        ))}
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <section
          className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3 sm:p-5"
          aria-label="Lịch theo tháng"
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold capitalize">
              {month.toLocaleDateString("vi-VN", { month: "long", year: "numeric" })}
            </h2>
            <div className="flex items-center gap-1">
              <Button variant="ghost" className="min-h-11" onClick={goToday}>
                Hôm nay
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-11 w-11"
                aria-label="Tháng trước"
                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1, 12))}
              >
                <ChevronLeft aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-11 w-11"
                aria-label="Tháng sau"
                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1, 12))}
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-y-1">
            {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((day) => (
              <div key={day} className="py-2 text-center text-xs font-semibold text-slate-500">
                {day}
              </div>
            ))}
            {cells.map((date) => {
              const key = calendarDateKey(date);
              const events = grouped.get(key) ?? [];
              const isSelected = key === selectedDate;
              return (
                <button
                  key={key}
                  aria-label={`${formatSchoolDate(key)}, ${events.length} buổi học`}
                  aria-pressed={isSelected}
                  aria-current={key === today ? "date" : undefined}
                  onClick={() => setSelectedDate(key)}
                  className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border transition-colors sm:min-h-16 ${isSelected ? "border-slate-900 bg-slate-900 text-white" : key === today ? "border-sky-600 bg-sky-50 text-sky-900" : "border-transparent hover:bg-slate-100"} ${!isSelected && date.getMonth() !== month.getMonth() ? "text-slate-400" : ""}`}
                >
                  <span className="text-sm font-semibold">{date.getDate()}</span>
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${events.length ? (isSelected ? "bg-white" : "bg-sky-600") : "bg-transparent"}`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
          <p className="mt-4 border-t pt-4 text-xs text-slate-600">
            <span aria-hidden="true" className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-sky-600" />
            Ngày có buổi dạy · Chọn ngày để xem đầy đủ các buổi.
          </p>
        </section>
        <section className="min-w-0 space-y-4" aria-labelledby="selected-day">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky-100 text-sky-800">
              <CalendarDays aria-hidden="true" className="h-5 w-5" />
            </span>
            <div>
              <h2 id="selected-day" className="font-bold">
                {selectedDate === today ? "Buổi dạy hôm nay" : `Buổi dạy ngày ${formatSchoolDate(selectedDate)}`}
              </h2>
              <p className="text-sm text-slate-600">{formatSchoolDate(selectedDate)} · Giờ Việt Nam</p>
            </div>
          </div>
          {schedules.isPending ? (
            <p role="status" className="rounded-2xl border bg-white p-6 text-sm text-slate-600">
              Đang tải lịch giảng dạy…
            </p>
          ) : !schedules.isError && selected.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
              <p className="font-semibold">Không có buổi dạy trong ngày này</p>
              <p className="mt-1 text-sm text-slate-600">Chọn ngày có dấu chấm trên lịch để xem buổi học.</p>
            </div>
          ) : (
            selected.map((item) => (
              <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-sky-800">
                    Tiết {item.startTiet}–{item.endTiet}
                  </p>
                  {item.sessionStatus === "OPEN" && item.date !== today ? (
                    <span className="text-xs font-semibold text-amber-800">Hết ngày điểm danh · Chưa kết thúc</span>
                  ) : item.sessionStatus ? (
                    <SessionBadge status={item.sessionStatus} />
                  ) : (
                    <span className="text-xs text-slate-500">
                      {item.date < today ? "Chưa ghi nhận điểm danh" : "Chưa mở điểm danh"}
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-bold">{item.courseName || item.courseCode || "Buổi học"}</h3>
                <p className="mt-1 text-sm text-slate-600">
                  {item.classCode}
                  {item.courseCode ? ` · ${item.courseCode}` : ""}
                </p>
                <p className="mt-2 text-sm text-slate-600">{item.startTime && item.endTime ? `${item.startTime.slice(0, 5)}–${item.endTime.slice(0, 5)}` : "Chưa có khung giờ cho các tiết này"}</p>
                <p className="mt-3 flex items-center gap-1.5 text-sm text-slate-600">
                  <MapPin aria-hidden="true" className="h-4 w-4" />
                  {item.roomName || "Chưa có phòng"}
                </p>
                <div className="mt-5 border-t pt-4">
                  {item.sessionId ? (
                    <Button
                      asChild
                      className="min-h-11 w-full"
                      variant={item.sessionStatus === "CLOSED" ? "outline" : "default"}
                    >
                      <Link
                        to={
                          item.sessionStatus === "CLOSED"
                            ? `/teacher/reports?sessionId=${item.sessionId}`
                            : `/teacher/session/${item.sessionId}`
                        }
                      >
                        {item.sessionStatus === "CLOSED" ? (
                          <ClipboardList aria-hidden="true" />
                        ) : (
                          <QrCode aria-hidden="true" />
                        )}
                        {item.sessionStatus === "CLOSED" ? "Xem kết quả" : item.date !== today ? "Xem và kết thúc phiên" : "Tiếp tục điểm danh"}
                      </Link>
                    </Button>
                  ) : (
                    <>
                      <Button
                        className="min-h-11 w-full"
                        disabled={create.isPending || item.date !== today}
                        onClick={() => create.mutate(item.id)}
                      >
                        <QrCode aria-hidden="true" />
                        {create.isPending && create.variables === item.id ? "Đang mở điểm danh…" : "Bắt đầu điểm danh"}
                      </Button>
                      {item.date !== today && (
                        <p className="mt-2 text-xs text-slate-500">Chỉ mở điểm danh vào ngày diễn ra buổi học.</p>
                      )}
                    </>
                  )}
                </div>
              </article>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
