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
    <header className="page-heading mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold">{title}</h1>
        {description && <p className="mt-2 max-w-3xl text-[13px] leading-6 text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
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
      <div className="border-b px-5 py-5 sm:px-6">
        <h2 className="flex items-center gap-2.5 text-sm font-semibold text-slate-800">
          <span aria-hidden="true" className="h-4 w-1 rounded-full bg-primary" />
          {title}
        </h2>
        {description && <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>}
      </div>
      <div className="space-y-5 p-5 sm:p-6">{children}</div>
      {actions && <FormActions>{actions}</FormActions>}
    </section>
  );
}
export function FormActions({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-3 border-t bg-slate-50/50 px-5 py-4 sm:px-6">
      {children}
    </div>
  );
}
