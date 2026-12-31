import { useEffect, useMemo, useState } from "react";
import { Clock3 } from "lucide-react";
import { type Lesson, timeLeft, upcomingLessons } from "@/lib/next-lesson";

export function NextLesson({
  items,
  teacher = false,
}: {
  items: Lesson[];
  teacher?: boolean;
}) {
  const [now, setNow] = useState(Date.now);
  const ordered = useMemo(() => upcomingLessons(items), [items]);
  const next = ordered.find((lesson) => lesson.start > now);
  const start = next?.start;
  useEffect(() => {
    if (!start) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [start]);
  const label = teacher ? "Ca dạy tiếp theo" : "Ca học tiếp theo";
  const item = next?.item;
  return (
    <section
      aria-label={label}
      className="flex flex-wrap items-center gap-3 border-t bg-gradient-to-r from-rose-50/70 to-white px-4 py-4 sm:px-6"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-primary shadow-sm ring-1 ring-rose-100">
        <Clock3 size={21} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-[1_1_12rem]">
        <h2 className="text-xs font-semibold text-primary">{label}</h2>
        {item ? (
          <>
            <p className="mt-1 break-words font-display font-bold text-slate-900">
              {item.courseName || item.courseCode || item.classCode}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {item.startTime?.slice(0, 5)} ·{" "}
              {item.date.split("-").reverse().join("/")}
              {(item.courseName || item.courseCode) && " · " + item.classCode}
              {item.roomName && " · " + item.roomName}
            </p>
          </>
        ) : (
          <p className="mt-1 text-sm text-slate-600">
            Chưa có ca sắp tới đã xác định giờ bắt đầu.
          </p>
        )}
      </div>
      {next && (
        <div className="flex flex-wrap items-baseline gap-x-3 rounded-xl border border-rose-100 bg-white px-4 py-2">
          <span className="text-xs font-medium text-slate-600">Còn</span>
          <span
            role="timer"
            className="font-display text-xl font-bold tabular-nums text-primary sm:text-2xl"
          >
            {timeLeft(next.start, now)}
          </span>
        </div>
      )}
    </section>
  );
}
