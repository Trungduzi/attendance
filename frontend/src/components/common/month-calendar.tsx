import { useMemo, useState } from "react";

import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";

interface MonthCalendarProps {
  month: Date;
  selectedDate: string;
  today: string;
  eventCounts: ReadonlyMap<string, number>;
  onMonthChange: (month: Date) => void;
  onSelect: (date: string) => void;
}
export function MonthCalendar({
  month,
  selectedDate,
  today,
  eventCounts,
  onMonthChange,
  onSelect
}: MonthCalendarProps) {
  const [expanded, setExpanded] = useState(false);
  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1, 12);
    first.setDate(1 - ((first.getDay() + 6) % 7));
    return Array.from(
      { length: 42 },
      (_, index) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + index, 12)
    );
  }, [month]);
  return (
    <section aria-label="Lịch theo tháng" className="workspace-panel p-4">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((value) => !value)}
        className="flex min-h-11 w-full items-center gap-3 text-left xl:hidden"
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600">
          <CalendarDays aria-hidden="true" className="h-5 w-5" />
        </span>
        <span className="flex-1">
          <span className="block text-xs font-semibold">{expanded ? "Thu gọn lịch tháng" : "Xem lịch tháng"}</span>
          <span className="mt-1 block text-[11px] capitalize text-muted-foreground">
            {month.toLocaleDateString("vi-VN", { month: "long", year: "numeric" })}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`}
        />
      </button>
      <div className={`${expanded ? "mt-4 block xl:mt-0" : "hidden"} xl:block`}>
        <div className="mb-3 flex items-center justify-between gap-1">
          <h2 className="font-display pl-1 text-[13px] font-bold capitalize text-slate-800" aria-live="polite">
            {month.toLocaleDateString("vi-VN", { month: "long", year: "numeric" })}
          </h2>
          <div className="flex">
            <Button
              size="icon"
              variant="ghost"
              aria-label="Tháng trước"
              onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() - 1, 1, 12))}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Tháng sau"
              onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() + 1, 1, 12))}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-7">
          {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((day) => (
            <span key={day} className="pb-2 text-center text-[11px] font-medium text-slate-500">
              {day}
            </span>
          ))}
          {cells.map((date) => {
            const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
            const active = key === selectedDate;
            const count = eventCounts.get(key) ?? 0;
            return (
              <button
                key={key}
                aria-label={`${date.toLocaleDateString("vi-VN")}, ${count} buổi học`}
                aria-pressed={active}
                aria-current={key === today ? "date" : undefined}
                onClick={() => {
                  onSelect(key);
                  if (date.getMonth() !== month.getMonth() || date.getFullYear() !== month.getFullYear())
                    onMonthChange(new Date(date.getFullYear(), date.getMonth(), 1, 12));
                }}
                className={`relative my-0.5 flex h-11 min-w-0 flex-col items-center justify-center rounded-xl text-xs transition-colors ${active ? "bg-primary font-semibold text-white" : key === today ? "bg-gold-100 font-semibold text-gold-700" : "hover:bg-slate-50"} ${!active && date.getMonth() !== month.getMonth() ? "text-slate-500" : ""}`}
              >
                <span>{date.getDate()}</span>
                {count > 0 && (
                  <span
                    aria-hidden="true"
                    className={`absolute bottom-1.5 h-1 w-1 rounded-full ${active ? "bg-white" : "bg-primary"}`}
                  />
                )}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex items-center justify-between border-t pt-2">
          <p className="flex items-center gap-2 text-[11px] text-slate-500">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-primary" />
            Có lịch học
          </p>
          <Button
            variant="ghost"
            className="text-xs text-primary"
            onClick={() => {
              onSelect(today);
              onMonthChange(new Date(`${today}T12:00:00`));
            }}
          >
            Về hôm nay
          </Button>
        </div>
      </div>
    </section>
  );
}
