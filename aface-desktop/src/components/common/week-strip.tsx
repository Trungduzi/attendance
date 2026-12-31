interface WeekStripProps {
  selectedDate: string;
  today: string;
  eventCounts: ReadonlyMap<string, number>;
  onSelect: (date: string) => void;
  onMonthChange: (date: Date) => void;
}

export function WeekStrip({ selectedDate, today, eventCounts, onSelect, onMonthChange }: WeekStripProps) {
  const start = new Date(`${selectedDate}T12:00:00`);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return (
    <nav
      aria-label="Chọn ngày trong tuần"
      className="grid grid-cols-7 divide-x border-y"
    >
      {Array.from({ length: 7 }, (_, index) => {
        const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index, 12);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
        const active = key === selectedDate;
        return (
          <button
            key={key}
            onClick={() => {
              onSelect(key);
              onMonthChange(new Date(date.getFullYear(), date.getMonth(), 1, 12));
            }}
            aria-label={`${date.toLocaleDateString("vi-VN")}, ${eventCounts.get(key) ?? 0} buổi học`}
            aria-pressed={active}
            aria-current={key === today ? "date" : undefined}
            className={`relative flex min-h-16 min-w-0 flex-col items-center justify-center gap-0.5 transition-colors focus-visible:z-1 focus-visible:-outline-offset-2 ${active ? "bg-brand-50/50 text-brand-800" : "text-muted-foreground hover:bg-slate-50"}`}
          >
            <span className="text-[10px] font-medium">{["T2", "T3", "T4", "T5", "T6", "T7", "CN"][index]}</span>
            <span className="calendar-day-number font-display text-base font-bold">
              {String(date.getDate()).padStart(2, "0")}
            </span>
            {(eventCounts.get(key) ?? 0) > 0 && (
              <span
                aria-hidden="true"
                className="absolute bottom-0.5 h-1 w-1 rounded-full bg-primary"
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}
