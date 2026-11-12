import type { LucideIcon } from "lucide-react";

export function ScheduleSummary({
  metrics,
  loading
}: {
  metrics: { label: string; count: number; icon: LucideIcon }[];
  loading: boolean;
}) {
  return (
    <section aria-label="Tổng quan lịch học" className="schedule-summary">
      {metrics.map(({ label, count, icon: Icon }, index) => (
        <article key={label} className={`overview-metric ${index === 0 ? "is-featured" : ""}`}>
          <span
            className={`hidden h-12 w-12 shrink-0 place-items-center rounded-2xl sm:grid ${index === 0 ? "bg-white/15 text-white" : index === 1 ? "bg-gold-100 text-gold-700" : "bg-slate-100 text-slate-600"}`}
          >
            <Icon aria-hidden="true" strokeWidth={1.6} className="h-[22px] w-[22px]" />
          </span>
          <div className="relative z-[1] min-w-0">
            <p
              className={`min-h-8 text-[11px] leading-4 sm:min-h-0 sm:text-xs ${index === 0 ? "text-white/85" : "text-muted-foreground"}`}
            >
              {label}
            </p>
            <p className="font-display mt-2 text-[28px] font-bold leading-none tracking-tight sm:text-[32px]">
              {loading ? "—" : count.toLocaleString("vi-VN")}
            </p>
          </div>
        </article>
      ))}
    </section>
  );
}
