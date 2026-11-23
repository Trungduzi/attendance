import { absenceWarning, formatAbsencePercentage } from "./absence-warning";

describe("attendance absence warning thresholds", () => {
  test("18 lessons warn from 3 absences and alert from 4", () => {
    expect(absenceWarning(2, 18)?.level).toBe("none");
    expect(absenceWarning(3, 18)).toEqual({ level: "warning", maximum: 4, warningFrom: 3 });
    expect(absenceWarning(4, 18)?.level).toBe("alarm");
    expect(absenceWarning(5, 18)?.level).toBe("alarm");
  });
  test("20 lessons warn from 4 and alert from 5", () => {
    expect(absenceWarning(3, 20)?.level).toBe("none");
    expect(absenceWarning(4, 20)?.level).toBe("warning");
    expect(absenceWarning(5, 20)?.level).toBe("alarm");
  });
  test("small classes never warn when nobody is absent", () => {
    for (const total of [1, 2, 3, 4, 7]) {
      expect(absenceWarning(0, total)?.level).toBe("none");
      expect(absenceWarning(1, total)?.level).toBe("alarm");
    }
  });
  test("does not warn without a valid total", () => {
    expect(absenceWarning(0, 0)).toBeNull();
    expect(absenceWarning(1, -1)).toBeNull();
    expect(absenceWarning(-1, 18)).toBeNull();
  });
  test("formats absence percentages in Vietnamese and handles missing totals", () => {
    expect(formatAbsencePercentage(3, 18)).toBe("16,7%");
    expect(formatAbsencePercentage(4, 18)).toBe("22,2%");
    expect(formatAbsencePercentage(0, 18)).toBe("0%");
    expect(formatAbsencePercentage(0, 0)).toBeNull();
  });
});
