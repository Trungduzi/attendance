export type AbsenceWarningLevel = "none" | "warning" | "alarm";

export function formatAbsencePercentage(absenceCount: number, totalLessons: number): string | null {
  if (!Number.isInteger(totalLessons) || totalLessons <= 0 || !Number.isInteger(absenceCount) || absenceCount < 0) return null;
  return `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format((absenceCount / totalLessons) * 100)}%`;
}

export function absenceWarning(absenceCount: number, totalLessons: number): { level: AbsenceWarningLevel; maximum: number; warningFrom: number } | null {
  if (!Number.isInteger(totalLessons) || totalLessons <= 0 || !Number.isInteger(absenceCount) || absenceCount < 0) return null;
  const maximum = Math.floor(totalLessons / 4);
  const warningFrom = Math.max(1, maximum - 1);
  const level = absenceCount === 0 ? "none" : absenceCount >= maximum ? "alarm" : absenceCount >= warningFrom ? "warning" : "none";
  return { level, maximum, warningFrom };
}
