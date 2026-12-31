import type { ReactNode } from "react";
import { CalendarPlus, GraduationCap, UsersRound } from "lucide-react";

import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const icons = { student: UsersRound, teacher: GraduationCap, lesson: CalendarPlus };

export function RosterHeader({ kind, title, children }: {
  kind: keyof typeof icons;
  title: ReactNode;
  children: ReactNode;
}) {
  const Icon = icons[kind];
  return (
    <DialogHeader className="flex-row items-start gap-3 space-y-0 border-b border-slate-200 pb-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 space-y-1">
        <DialogTitle className="wrap-anywhere text-xl font-bold leading-snug text-slate-900">{title}</DialogTitle>
        <DialogDescription className="text-sm leading-5 text-slate-600">{children}</DialogDescription>
      </div>
    </DialogHeader>
  );
}
