/** @jest-environment jsdom */
import { act, createElement } from "react";

import api from "@/services/api/axios";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";

import AcademicClassDetailPage from "./academic-class-detail";

jest.mock("@/services/api/axios", () => ({
  get: jest.fn(),
  request: jest.fn(),
  patch: jest.fn(),
  post: jest.fn(),
  delete: jest.fn()
}));
jest.mock("react-router-dom", () => ({
  Link: "a",
  useParams: () => ({ id: "1" }),
  useSearchParams: () => [new URLSearchParams("tab=sessions")]
}));
jest.mock("sonner", () => ({ toast: { success: jest.fn() } }));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const key = ["academic", "class", "1", "", 0];
const teachers = [
  { id: "old", code: "GV01", name: "Nguyễn Lan" },
  { id: "new", code: "GV02", name: "Trần Nam" }
];
const courseClass = {
  id: "1",
  code: "A",
  courseCode: "A",
  courseName: "Toán",
  termId: "T",
  teacherId: teachers[0].id,
  teacherName: teachers[0].name,
  archived: false,
  termClosed: false
};
const detail = {
  courseClass,
  students: [],
  lessons: [{ scheduleId: "S", date: "2025-09-01", sessionId: "P", status: "CLOSED", teacherName: teachers[0].name }],
  total: 0
};
let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
let client: QueryClient;

const button = (text: string, parent: ParentNode = container) =>
  Array.from(parent.querySelectorAll("button")).find((b) => b.textContent?.trim() === text);

async function clickAndRefresh(target: HTMLButtonElement) {
  await act(async () => target.click());
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(async () => {
  jest.clearAllMocks();
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  const terms = [{ id: "T", name: "HK1", academicYear: "2025-2026" }];
  const lookups = { teachers, courses: [] };
  client.setQueryData(key, detail);
  client.setQueryData(["academic", "terms"], terms);
  client.setQueryData(["academic", "lookups"], lookups);
  jest.mocked(api.patch).mockResolvedValue({ data: null });
  jest.mocked(api.request).mockResolvedValue({ data: { id: "1" } });
  jest.mocked(api.get).mockImplementation(async (url) => {
    if (url.endsWith("/terms")) return { data: terms };
    if (url.endsWith("/lookups")) return { data: lookups };
    if (url.endsWith("/rooms")) return { data: [] };
    return { data: detail };
  });
  await act(async () => {
    root.render(createElement(QueryClientProvider, { client }, createElement(AcademicClassDetailPage)));
  });
});

afterEach(() => {
  act(() => root.unmount());
  client.clear();
  container.remove();
});

test("changing the teacher preserves the teacher of past lessons and keeps lesson creation available", async () => {
  act(() => button("Thiết lập lớp")!.click());
  const form = document.querySelector<HTMLFormElement>('[role="dialog"] form')!;
  expect(form.querySelector('input[type="checkbox"]')).toBeNull();
  const teacher = form.querySelector<HTMLSelectElement>("#class-teacher")!;
  act(() => {
    teacher.value = teachers[1].id;
    teacher.dispatchEvent(new Event("change", { bubbles: true }));
  });
  jest.mocked(api.get).mockResolvedValueOnce({
    data: { ...detail, courseClass: { ...courseClass, teacherId: teachers[1].id, teacherName: teachers[1].name } }
  });
  await clickAndRefresh(button("Lưu lớp học phần", form)!);
  const request = jest.mocked(api.request).mock.calls[0][0];
  expect(request.data).toHaveProperty("teacherId", teachers[1].id);
  expect(request.data).not.toHaveProperty("archived");
  expect(container.querySelector("header")?.textContent).toContain(teachers[1].name);
  expect(container.querySelector("tbody")?.textContent).toContain(teachers[0].name);
  act(() => button("Thêm buổi học")!.click());
  expect(document.querySelector('[role="dialog"] input[name="date"]')).not.toBeNull();
});

test("ending and reopening a class each require confirmation and refresh the available actions", async () => {
  act(() => button("Kết thúc lớp")!.click());
  expect(api.patch).not.toHaveBeenCalled();
  jest.mocked(api.get).mockResolvedValueOnce({ data: { ...detail, courseClass: { ...courseClass, archived: true } } });
  await clickAndRefresh(button("Kết thúc lớp", document.querySelector('[role="dialog"]')!)!);
  expect(api.patch).toHaveBeenCalledWith("/admin/academic/classes/1/completion", { completed: true }, { silent: true });
  expect(button("Thêm buổi học")).toBeUndefined();
  expect(button("Thiết lập lớp")).toBeUndefined();
  expect(container.textContent).not.toContain("Nhập thời khóa biểu");
  expect(button("Xem kết quả")).toBeDefined();
  act(() => button("Mở lại lớp")!.click());
  await clickAndRefresh(button("Mở lại lớp", document.querySelector('[role="dialog"]')!)!);
  expect(api.patch).toHaveBeenLastCalledWith(
    "/admin/academic/classes/1/completion",
    { completed: false },
    { silent: true }
  );
  expect(button("Thêm buổi học")?.disabled).toBe(false);
  expect(button("Thiết lập lớp")?.disabled).toBe(false);
});

test("locking the term closes open settings and prevents all class changes", async () => {
  act(() => button("Thiết lập lớp")!.click());
  expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  await act(async () => {
    client.setQueryData(key, { ...detail, courseClass: { ...courseClass, termClosed: true } });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  expect(button("Thiết lập lớp")).toBeUndefined();
  expect(button("Thêm buổi học")).toBeUndefined();
  expect(button("Kết thúc lớp")).toBeUndefined();
  expect(button("Mở lại lớp")).toBeUndefined();
  expect(container.textContent).not.toContain("Nhập thời khóa biểu");
});

async function showLessons() {
  const lessons = [
    ...detail.lessons,
    { scheduleId: "locked", date: "2026-06-01", scheduleLocked: true },
    { scheduleId: "a", date: "2026-06-08", roomName: "A1", startTiet: 1, endTiet: 3 },
    { scheduleId: "b", date: "2026-06-15", roomName: "A2", startTiet: 4, endTiet: 6 }
  ];
  await act(async () => {
    client.setQueryData(key, { ...detail, lessons });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

const lessonForm = () => document.querySelector<HTMLFormElement>('[role="dialog"] form')!;
function fill(name: string, value: string) {
  const input = lessonForm().querySelector<HTMLInputElement>(`[name="${name}"]`)!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

test("select all only deletes the editable lessons after confirmation", async () => {
  await showLessons();
  expect(container.querySelectorAll('tbody input[type="checkbox"]')).toHaveLength(2);
  act(() => container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click());
  act(() => button("Xóa")!.click());
  expect(api.delete).not.toHaveBeenCalled();
  expect(lessonForm().querySelectorAll("li")).toHaveLength(2);
  await clickAndRefresh(button("Xóa 2 buổi", lessonForm())!);
  expect(api.delete).toHaveBeenCalledWith("/admin/academic/classes/1/lessons", {
    data: { scheduleIds: ["a", "b"] },
    silent: true
  });
});

test("editing the room of all lessons preserves their different dates and periods", async () => {
  await showLessons();
  act(() => container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click());
  act(() => button("Sửa")!.click());
  fill("room", "B101");
  await clickAndRefresh(button("Lưu 2 buổi", lessonForm())!);
  expect(api.patch).toHaveBeenCalledWith(
    "/admin/academic/classes/1/lessons",
    { scheduleIds: ["a", "b"], room: "B101" },
    { silent: true }
  );
});

test("single lesson editing pre-fills the selected day and preserves the form on conflicts", async () => {
  await showLessons();
  jest.mocked(api.patch).mockRejectedValueOnce(new Error("Trùng lịch phòng"));
  act(() => container.querySelector<HTMLButtonElement>('button[aria-label^="Sửa buổi"]')!.click());
  expect(new FormData(lessonForm()).get("date")).toBe("2026-06-08");
  fill("date", "2026-06-11");
  await clickAndRefresh(button("Lưu buổi học", lessonForm())!);
  expect(api.patch).toHaveBeenCalledWith(
    "/admin/academic/classes/1/lessons",
    { scheduleIds: ["a"], date: "2026-06-11" },
    { silent: true }
  );
  expect(lessonForm().querySelector('[role="alert"]')?.textContent).toContain("Trùng lịch phòng");
  expect(new FormData(lessonForm()).get("date")).toBe("2026-06-11");
});

test("weekly creation includes each selected weekday through the last day", async () => {
  act(() => button("Thêm buổi học")!.click());
  act(() => button("Lặp hằng tuần", lessonForm())!.click());
  fill("date", "2026-06-01");
  fill("until", "2026-06-08");
  act(() => button("T4", lessonForm())!.click());
  fill("room", "B101");
  fill("startTiet", "1");
  fill("endTiet", "3");
  await clickAndRefresh(button("Lưu 3 buổi", lessonForm())!);
  expect(api.post).toHaveBeenCalledWith(
    "/admin/academic/classes/1/lessons/batch",
    { dates: ["2026-06-01", "2026-06-03", "2026-06-08"], room: "B101", startTiet: 1, endTiet: 3 },
    { silent: true }
  );
});
