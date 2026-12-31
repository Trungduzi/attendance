/** @jest-environment jsdom */
import { historyTime } from "./attendance-history-data";

describe("historyTime", () => {
  test("returns the fallback when no attendance time exists", () => {
    expect(historyTime(null)).toBe("Chưa ghi nhận");
  });

  test("formats timestamps in Vietnamese time using a 24-hour clock", () => {
    expect(historyTime("2026-12-24T07:05:09Z")).toBe("14:05:09 24/12/2026");
    expect(historyTime("2026-12-24T17:00:00Z")).toBe("00:00:00 25/12/2026");
  });
});
