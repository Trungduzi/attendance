/** @jest-environment jsdom */
import { act, createElement } from "react";

import { createRoot } from "react-dom/client";

import {
  calendarDateKey,
  formatSchoolDate,
  formatSchoolTime,
  schoolToday,
  secondsRemaining,
  useLessonClock
} from "./teacher-data";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe("teacher date helpers", () => {
  test("schoolToday uses Asia/Ho_Chi_Minh across UTC day boundaries", () => {
    expect(schoolToday(new Date("2026-12-23T16:59:59Z"))).toBe("2026-12-23");
    expect(schoolToday(new Date("2026-12-23T17:00:00Z"))).toBe("2026-12-24");
    expect(schoolToday(new Date("2026-12-31T17:00:00Z"))).toBe("2027-01-01");
    expect(schoolToday(new Date("2028-02-28T17:00:00Z"))).toBe("2028-02-29");
  });

  test("calendarDateKey pads single-digit months and days", () => {
    expect(calendarDateKey(new Date(2026, 0, 5, 12))).toBe("2026-01-05");
    expect(calendarDateKey(new Date(2026, 8, 9, 12))).toBe("2026-09-09");
    expect(calendarDateKey(new Date(2026, 11, 31, 23, 59, 59))).toBe("2026-12-31");
  });

  test("formatSchoolDate and formatSchoolTime keep school-local dates stable", () => {
    expect(formatSchoolDate("2026-12-24")).toBe("24/12/2026");
    expect(formatSchoolTime(null)).toBe("—");
    expect(formatSchoolTime("2026-12-24T07:05:09Z")).toBe("14:05:09");
    expect(formatSchoolTime("2026-12-24T17:00:00Z")).toBe("00:00:00");
  });

  test("secondsRemaining rounds up and clamps expired or invalid timestamps", () => {
    const now = Date.parse("2026-12-24T07:00:00Z");
    expect(secondsRemaining("2026-12-24T07:00:10Z", now)).toBe(10);
    expect(secondsRemaining("2026-12-24T07:00:10.001Z", now)).toBe(11);
    expect(secondsRemaining("2026-12-24T06:59:59Z", now)).toBe(0);
    expect(secondsRemaining(null, now)).toBe(0);
    expect(secondsRemaining(undefined, now)).toBe(0);
    expect(secondsRemaining("not-a-date", now)).toBe(0);
  });
});

describe("useLessonClock", () => {
  type Lessons = Parameters<typeof useLessonClock>[0];

  function mountClock(lessons: Lessons) {
    const container = document.createElement("div");
    const root = createRoot(container);
    let clock: ReturnType<typeof useLessonClock> | undefined;
    function Harness() {
      clock = useLessonClock(lessons);
      return null;
    }
    act(() => root.render(createElement(Harness)));
    return {
      get current() {
        return clock!;
      },
      unmount: () => act(() => root.unmount())
    };
  }

  test("updates the school day and lesson end state at Vietnamese boundaries", () => {
    jest.useFakeTimers({ now: Date.parse("2026-12-24T07:54:59Z") });
    const lessons = [
      { date: "2026-12-24", endTime: "14:55:00" },
      { date: "2026-12-24", endTime: "17:30:00" }
    ];
    const clock = mountClock(lessons);
    try {
      expect(clock.current.today).toBe("2026-12-24");
      expect(clock.current.hasEnded(lessons[0])).toBe(false);
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      expect(clock.current.hasEnded(lessons[0])).toBe(true);
      expect(clock.current.hasEnded(lessons[1])).toBe(false);
      act(() => {
        jest.advanceTimersByTime(155 * 60000);
      });
      expect(clock.current.hasEnded(lessons[1])).toBe(true);
    } finally {
      clock.unmount();
      jest.useRealTimers();
    }
  });

  test("rolls over to the next school day at Vietnamese midnight", () => {
    jest.useFakeTimers({ now: Date.parse("2026-12-24T16:59:59Z") });
    const clock = mountClock([]);
    try {
      expect(clock.current.today).toBe("2026-12-24");
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      expect(clock.current.today).toBe("2026-12-25");
    } finally {
      clock.unmount();
      jest.useRealTimers();
    }
  });
});
