/** @jest-environment jsdom */
import { act, createElement } from "react";

import { createRoot } from "react-dom/client";

import { ClassLessonCalendar } from "./class-lesson-calendar";
import type { TeacherSchedule } from "./teacher-data";

jest.mock("react-router-dom", () => ({ Link: "a" }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const lesson: TeacherSchedule = {
  id: "first",
  date: "2026-12-24",
  startTiet: 7,
  endTiet: 9,
  startTime: "12:30:00",
  endTime: "14:55:00",
  courseCode: "A",
  courseName: "A",
  classCode: "A",
  roomName: null,
  sessionId: null,
  sessionStatus: null,
  canManualOpen: true
};

test("an idle calendar removes each initial open action exactly at its scheduled Vietnamese end time", () => {
  jest.useFakeTimers({ now: Date.parse("2026-12-24T07:54:59Z") });
  const container = document.createElement("div");
  const root = createRoot(container);
  const lessons = [
    lesson,
    { ...lesson, id: "next", startTiet: 10, endTiet: 12, startTime: "15:00", endTime: "17:30" }
  ];
  const buttons = () => container.querySelectorAll("article button");
  try {
    act(() => root.render(createElement(ClassLessonCalendar, { lessons, creating: false, onCreate: jest.fn() })));
    expect(buttons()).toHaveLength(2);
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(buttons()).toHaveLength(1);
    expect(container.querySelector("article")?.textContent).toContain("Đã hết giờ học");
    act(() => {
      jest.advanceTimersByTime(155 * 60000);
    });
    expect(buttons()).toHaveLength(0);
  } finally {
    act(() => root.unmount());
    jest.useRealTimers();
  }
});
