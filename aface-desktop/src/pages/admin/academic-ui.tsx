import type { ReactNode, SelectHTMLAttributes } from "react";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";

export function Field({
  label,
  id,
  children,
  hint
}: {
  label: string;
  id: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <div className="min-w-0 space-y-2">
      <label htmlFor={id} className="block text-xs font-semibold text-slate-700">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs leading-5 text-slate-500">{hint}</p>}
    </div>
  );
}
export function AcademicSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={`min-h-11 w-full min-w-0 rounded-xl border border-input bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60 ${props.className || ""}`}
    />
  );
}
export function Pager({
  page,
  size,
  total,
  onPage,
  busy
}: {
  page: number;
  size: number;
  total: number;
  onPage: (page: number) => void;
  busy?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/50 px-5 py-3 text-xs text-slate-600">
      <p aria-live="polite">
        {total ? `${page * size + 1}–${Math.min((page + 1) * size, total)} / ${total}` : "0 kết quả"}
      </p>
      <div className="flex items-center gap-2">
        <Button variant="outline" disabled={page === 0 || busy} onClick={() => onPage(page - 1)}>
          <ChevronLeft aria-hidden="true" />
          Trước
        </Button>
        <span className="px-2">Trang {page + 1}</span>
        <Button variant="outline" disabled={(page + 1) * size >= total || busy} onClick={() => onPage(page + 1)}>
          Sau
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
export function AcademicEmpty({ children }: { children: ReactNode }) {
  return <div className="p-10 text-center text-sm leading-6 text-slate-500">{children}</div>;
}
export function AcademicStats({
  items
}: {
  items: { label: string; value: number | string; note?: string; accent?: boolean }[];
}) {
  return (
    <dl className="grid grid-cols-2 gap-px bg-border @3xl:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="min-w-0 bg-card px-(--panel-inset) py-4">
          <dt className="text-xs font-semibold leading-5 text-slate-700">{item.label}</dt>
          <dd>
            <span
              className={`font-display mt-2 block text-3xl font-bold tracking-tight tabular-nums ${item.accent ? "text-primary" : "text-foreground"}`}
            >
              {typeof item.value === "number" ? item.value.toLocaleString("vi-VN") : item.value}
            </span>
            {item.note && <span className="mt-2 block text-xs leading-5 text-muted-foreground">{item.note}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
