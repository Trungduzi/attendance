export type Lesson = {
  date: string;
  startTime: string | null;
  courseName: string | null;
  courseCode: string | null;
  classCode: string;
  roomName: string | null;
};

export function upcomingLessons(items: Lesson[]) {
  return items
    .flatMap((item) => {
      if (!item.startTime) return [];
      const start = Date.parse(item.date + "T" + item.startTime + "+07:00");
      return Number.isFinite(start) ? [{ item, start }] : [];
    })
    .sort((a, b) => a.start - b.start);
}

export function timeLeft(start: number, now: number) {
  const seconds = Math.max(0, Math.ceil((start - now) / 1000));
  const days = Math.floor(seconds / 86400);
  const clock = [
    Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  return (days ? days + " ngày " : "") + clock;
}
