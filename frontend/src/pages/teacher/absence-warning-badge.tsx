import { TriangleAlert } from "lucide-react";
import { absenceWarning, formatAbsencePercentage } from "./absence-warning";

export function AbsenceWarningBadge({ absenceCount, totalLessons }: { absenceCount: number; totalLessons: number }) {
  const warning = absenceWarning(absenceCount, totalLessons);
  if (!warning || warning.level === "none") return null;
  const alarm = warning.level === "alarm";
  return <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${alarm ? "border-rose-200 bg-rose-50 text-rose-800" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
    <TriangleAlert aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
    <span>{alarm ? "Báo động vắng" : "Cảnh báo vắng"} <span className="whitespace-nowrap">({formatAbsencePercentage(absenceCount, totalLessons)})</span></span>
  </span>;
}
