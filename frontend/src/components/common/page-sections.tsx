import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
  actions
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="page-heading flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0 flex-[1_1_20rem]">
        <h1 className="text-balance font-bold">{title}</h1>
        {description && <p className="mt-1.5 max-w-3xl text-[13px] leading-6 text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
export function FormSection({
  title,
  description,
  children,
  actions
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="workspace-panel">
      <div className="border-b bg-slate-50/50 px-(--panel-inset) py-4">
        <h2 className="font-display text-base font-bold tracking-tight text-slate-800">{title}</h2>
        {description && <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>}
      </div>
      <div className="space-y-4 p-(--panel-inset)">{children}</div>
      {actions && <FormActions>{actions}</FormActions>}
    </section>
  );
}
export function FormActions({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 border-t bg-slate-50/50 px-(--panel-inset) py-3">
      {children}
    </div>
  );
}
