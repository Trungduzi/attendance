import { CalendarDays, Clock3 } from "lucide-react";
import { NavLink } from "react-router-dom";

const importPages = [
  { to: "/admin/import-timetable", label: "Thời khóa biểu", icon: CalendarDays },
  { to: "/admin/import-lesson-times", label: "Khung giờ ca học", icon: Clock3 }
];

export function ScheduleImportNav() {
  return (
    <nav
      aria-label="Nhập lịch học"
      className="mb-5 flex w-fit max-w-full flex-wrap gap-1 rounded-2xl border bg-muted p-1"
    >
      {importPages.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-xs font-semibold transition-colors ${isActive ? "bg-card text-primary shadow-sm" : "text-slate-600 hover:text-foreground"}`
          }
        >
          <Icon aria-hidden="true" className="size-4" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
