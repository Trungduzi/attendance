/** @jest-environment jsdom */
import { act, createElement } from "react";

import api from "@/services/api/axios";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import * as XLSX from "xlsx";

import ImportLessonTimesPage from "./import-lesson-times";

jest.mock("@/services/api/axios", () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock("./schedule-import-nav", () => ({ ScheduleImportNav: () => null }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const slots = [
  { startTiet: 4, endTiet: 6, startTime: "09:30:00", endTime: "11:55:00" },
  { startTiet: 7, endTiet: 9, startTime: "12:30:00", endTime: "14:55:00" },
  { startTiet: 10, endTiet: 12, startTime: "15:00:00", endTime: "17:25:00" }
];
let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
let client: QueryClient;

const button = (selector: string) => document.querySelector<HTMLButtonElement>(selector)!;
const edit = () => button('[aria-label="Chỉnh sửa giờ tiết 7–9"]');
const submit = () => button('[role="dialog"] button[type="submit"]');
const time = (field: "start" | "end") => document.querySelector<HTMLInputElement>(`#slot-${field}`)!;

function change(field: "start" | "end", value: string) {
  act(() => {
    const input = time(field);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

beforeEach(async () => {
  client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  client.setQueryData(["admin", "lesson-time-slots"], slots);
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  await act(async () => {
    root.render(createElement(QueryClientProvider, { client }, createElement(ImportLessonTimesPage)));
  });
  await act(async () => edit().click());
});

afterEach(() => {
  act(() => root.unmount());
  client.clear();
  container.remove();
  jest.resetAllMocks();
});

test("only the edited pair is sent and all applied hours refresh", async () => {
  expect(time("start").value).toBe("12:30");
  expect(time("end").value).toBe("14:55");
  expect(submit().disabled).toBe(true);
  change("start", "12:45");
  change("end", "15:00");
  const edited = { ...slots[1], startTime: "12:45:00", endTime: "15:00:00" };
  jest.mocked(api.post).mockResolvedValueOnce({ data: { slots: 1, updatedSchedules: 3 } });
  jest.mocked(api.get).mockResolvedValueOnce({ data: [slots[0], edited, slots[2]] });
  await act(async () => submit().click());
  expect(api.post).toHaveBeenCalledWith("/admin/lesson-time-slots", { rows: [edited] }, { silent: true });
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  expect(container.textContent).toContain("12:45–15:00");
  expect(container.textContent).toContain("09:30–11:55");
  expect(container.textContent).toContain("cập nhật 3 lịch học");
  expect(container.querySelector('input[type="file"]')).toBeTruthy();
});

test("rejects invalid intervals and overlap with either adjacent slot, then discards canceled edits", async () => {
  change("start", "11:50");
  expect(submit().disabled).toBe(true);
  change("start", "14:55");
  expect(submit().disabled).toBe(true);
  change("end", "15:01");
  expect(submit().disabled).toBe(true);
  expect(document.querySelector('[role="alert"]')?.textContent).toContain("15:00");
  await act(async () => button('form button[type="button"]').click());
  await act(async () => edit().click());
  expect(time("start").value).toBe("12:30");
  expect(time("end").value).toBe("14:55");
  expect(api.post).not.toHaveBeenCalled();
});

test("server errors leave the edited values available for retry", async () => {
  change("end", "14:50");
  jest.mocked(api.post).mockRejectedValueOnce(new Error("Không lưu được ca"));
  await act(async () => submit().click());
  expect(document.querySelector('[role="dialog"] [role="alert"]')?.textContent).toContain("Không lưu được ca");
  expect(time("end").value).toBe("14:50");
  expect(submit().disabled).toBe(false);
});

test("Excel import still submits all rows after canceling a single edit", async () => {
  await act(async () => button('form button[type="button"]').click());
  const workbook = XLSX.utils.book_new();
  const data = [
    ["Tiết bắt đầu", "Tiết kết thúc", "Giờ bắt đầu", "Giờ kết thúc"],
    ...slots.map((s) => [s.startTiet, s.endTiet, s.startTime, s.endTime])
  ];
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(data), "Hours");
  const file = {
    name: "hours.xlsx",
    arrayBuffer: async () => XLSX.write(workbook, { bookType: "xlsx", type: "array" })
  };
  const picker = container.querySelector('input[type="file"]')!;
  Object.defineProperty(picker, "files", { value: [file] });
  await act(async () => {
    picker.dispatchEvent(new Event("change", { bubbles: true }));
  });
  jest.mocked(api.post).mockResolvedValueOnce({ data: { slots: 3, updatedSchedules: 1 } });
  jest.mocked(api.get).mockResolvedValueOnce({ data: slots });
  const save = Array.from(container.querySelectorAll("button")).find(
    (b) => b.textContent === "Lưu và đồng bộ lịch học"
  );
  await act(async () => save!.click());
  expect(api.post).toHaveBeenCalledWith("/admin/lesson-time-slots", { rows: slots }, { silent: true });
  expect(container.textContent).toContain("Đã lưu 3 ca");
});
