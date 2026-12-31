import { timeLeft, upcomingLessons } from "./next-lesson";

test("uses Vietnam time, ignores missing times and advances at the start of class", () => {
  const lesson = {
    date: "2026-12-24",
    classCode: "CT",
    roomName: null,
    courseName: null,
    courseCode: null,
  };
  const sorted = upcomingLessons(
    ["09:00", null, "07:00:00", "invalid"].map((startTime) => ({
      ...lesson,
      startTime,
    })),
  );
  const now = Date.parse("2026-12-24T00:00:00Z");
  expect(sorted.map((s) => s.start)).toEqual([now, now + 7200000]);
  expect(sorted.find((s) => s.start > now)?.item.startTime).toBe("09:00");
  expect(upcomingLessons([])).toEqual([]);
});
test("formats days and rounds positive partial seconds up", () => {
  expect(timeLeft(90061000, 0)).toBe("1 ngày 01:01:01");
  expect(timeLeft(1, 0)).toBe("00:00:01");
  expect(timeLeft(0, 1)).toBe("00:00:00");
});
test("keeps Vietnam date boundaries across year end and leap day", () => {
  const lesson = {
    classCode: "CT",
    roomName: null,
    courseName: null,
    courseCode: null,
  };
  const sorted = upcomingLessons([
    { ...lesson, date: "2028-02-29", startTime: "07:00" },
    { ...lesson, date: "2026-12-31", startTime: "23:30" },
    { ...lesson, date: "2027-01-01", startTime: "00:15" },
  ]);
  expect(sorted.map((entry) => new Date(entry.start).toISOString())).toEqual([
    "2026-12-31T16:30:00.000Z",
    "2026-12-31T17:15:00.000Z",
    "2028-02-29T00:00:00.000Z",
  ]);
});
