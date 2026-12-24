/** @jest-environment jsdom */
import { act, createElement } from "react";

import api from "@/services/api/axios";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";

import { type Lesson } from "./academic-data";
import { AcademicReconcile } from "./academic-reconcile";

jest.mock("@/services/api/axios", () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock("sonner", () => ({ toast: { success: jest.fn() } }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const students = [
  { id: "1", mssv: "SV01", name: "Đặng Thị Hà" },
  { id: "2", mssv: "SV02", name: "Lê Minh" },
  { id: "3", mssv: "SV03", name: "Trần An" }
];
const onSaved = jest.fn();
let root: ReturnType<typeof createRoot>;
let client: QueryClient;

async function renderDialog() {
  client = new QueryClient();
  root = createRoot(document.createElement("div"));
  await act(async () => {
    root.render(
      createElement(
        QueryClientProvider,
        { client },
        createElement(AcademicReconcile, {
          classId: "class",
          lesson: { scheduleId: "lesson", date: "2026-01-01", startTiet: 1, endTiet: 3 } as Lesson,
          onClose: jest.fn(),
          onSaved
        })
      )
    );
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

afterEach(() => {
  act(() => root.unmount());
  client.clear();
  jest.clearAllMocks();
});

function typeValue(selector: string, value: string) {
  const field = document.querySelector(selector)!;
  act(() => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value")!.set!.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

test("defaults to present and saves the full roster across name and MSSV searches", async () => {
  jest.mocked(api.get).mockResolvedValueOnce({ data: { students } });
  jest.mocked(api.post).mockResolvedValueOnce({ data: { sessionId: "saved" } });
  await renderDialog();
  expect(api.get).toHaveBeenCalledWith("/teacher/classes/class", expect.anything());
  expect(document.querySelectorAll('input[value="PRESENT"]:checked')).toHaveLength(3);
  const confirm = document.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
  const submit = document.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  typeValue("textarea", "Danh sách ký tên");
  act(() => confirm.click());
  expect(submit.disabled).toBe(false);
  typeValue('input[type="search"]', "dang thi ha");
  expect(document.querySelectorAll("li")).toHaveLength(1);
  act(() => document.querySelector<HTMLInputElement>('input[value="ABSENT"]')!.click());
  expect(confirm.checked).toBe(false);
  expect(submit.disabled).toBe(true);
  typeValue('input[type="search"]', "sv02");
  act(() => document.querySelector<HTMLInputElement>('input[value="LATE"]')!.click());
  typeValue('input[type="search"]', "SV01");
  expect(document.querySelector('input[value="ABSENT"]:checked')).toBeTruthy();
  expect(document.querySelector('[aria-live="polite"]')?.textContent).toContain("Có mặt 1");
  act(() => confirm.click());
  await act(async () => submit.click());
  expect(api.post).toHaveBeenCalledWith(
    "/admin/academic/classes/class/schedules/lesson/reconcile",
    {
      reason: "Danh sách ký tên",
      entries: [
        { mssv: "SV01", status: "ABSENT" },
        { mssv: "SV02", status: "LATE" },
        { mssv: "SV03", status: "PRESENT" }
      ]
    },
    expect.anything()
  );
  expect(onSaved).toHaveBeenCalledWith("saved");
});

test("an empty roster cannot be submitted", async () => {
  jest.mocked(api.get).mockResolvedValueOnce({ data: { students: [] } });
  await renderDialog();
  expect(document.body.textContent).toContain("Lớp chưa có sinh viên");
  expect(document.querySelector("form")).toBeNull();
});
