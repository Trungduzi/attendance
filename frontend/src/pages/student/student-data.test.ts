/** @jest-environment jsdom */
import { calendarDateKey, displayDate, todayInVietnam } from "./student-data";

describe("student date helpers", () => {
  test("todayInVietnam follows Asia/Ho_Chi_Minh across UTC day boundaries", () => {
    expect(todayInVietnam(new Date("2026-12-23T16:59:59Z"))).toBe("2026-12-23");
    expect(todayInVietnam(new Date("2026-12-23T17:00:00Z"))).toBe("2026-12-24");
    expect(todayInVietnam(new Date("2026-12-31T17:00:00Z"))).toBe("2027-01-01");
    expect(todayInVietnam(new Date("2028-02-28T17:00:00Z"))).toBe("2028-02-29");
  });

  test("calendarDateKey pads single-digit months and days", () => {
    expect(calendarDateKey(new Date(2026, 0, 5, 12))).toBe("2026-01-05");
    expect(calendarDateKey(new Date(2026, 8, 9, 12))).toBe("2026-09-09");
    expect(calendarDateKey(new Date(2026, 11, 31, 23, 59, 59))).toBe("2026-12-31");
  });

  test("displayDate shows the Vietnamese weekday and date", () => {
    expect(displayDate("2026-01-01")).toBe("Thứ Năm, 01/01/2026");
    expect(displayDate("2026-12-24")).toBe("Thứ Năm, 24/12/2026");
    expect(displayDate("2025-12-31")).toBe("Thứ Tư, 31/12/2025");
  });
});
