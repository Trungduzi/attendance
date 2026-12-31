import type { LucideIcon } from "lucide-react";

const iconColors = ["text-primary", "text-gold-700", "text-slate-600"];

export function ScheduleSummary({
  metrics,
  loading,
  ariaLabel = "Tổng quan lịch học"
}: {
  metrics: { label: string; count: number; icon: LucideIcon }[];
  loading: boolean;
  ariaLabel?: string;
}) {
  return (
    <dl aria-label={ariaLabel} className="grid auto-cols-fr grid-flow-col divide-x bg-white">
      {metrics.map(({ label, count, icon: Icon }, index) => (
        <div key={label} className="grid min-w-0 grid-rows-[1fr_auto] px-3 py-3 sm:px-(--panel-inset) sm:py-4">
          <dt className="flex items-start gap-2 text-xs font-medium text-slate-600">
            <Icon
              aria-hidden="true"
              size={16}
              strokeWidth={1.8}
              className={`hidden shrink-0 sm:block ${iconColors[index % iconColors.length]}`}
            />
            {label}
          </dt>
          <dd className="mt-1.5 font-display text-[clamp(1.65rem,2.4vw,2rem)] leading-tight font-bold tracking-tight tabular-nums">
            {loading ? "—" : count.toLocaleString("vi-VN")}
          </dd>
        </div>
      ))}
    </dl>
  );
}
