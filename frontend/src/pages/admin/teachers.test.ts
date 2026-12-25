/** @jest-environment jsdom */
import { act, createElement } from "react";

import api from "@/services/api/axios";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";

import TeachersPage from "./teachers";

jest.mock("./teachers.css", () => ({}));
jest.mock("@/services/api/axios", () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock("./add-student", () => ({}));
jest.mock("react-router-dom", () => ({
  Link: "a",
  useSearchParams: () => [new URLSearchParams()]
}));
jest.mock("sonner", () => ({ toast: { success: jest.fn() } }));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

test("the teacher directory opens a form, keeps it on errors and refreshes after creation", async () => {
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  const client = new QueryClient();
  const teacher = { code: "GV-01", name: "Nguyễn Hà", email: "", phone: "0901234567", password: "test-only-password" };
  jest
    .mocked(api.get)
    .mockResolvedValueOnce({ data: [] })
    .mockResolvedValue({
      data: [{ id: "1", code: "GV-02", name: teacher.name, phone: teacher.phone, assignments: [] }]
    });
  jest
    .mocked(api.post)
    .mockRejectedValueOnce(new Error("Mã giảng viên đã tồn tại"))
    .mockResolvedValueOnce({ data: null });
  try {
    await act(async () => {
      root.render(createElement(QueryClientProvider, { client }, createElement(TeachersPage)));
    });
    const add = container.querySelector<HTMLButtonElement>("header button")!;
    expect(add.textContent).toBe("Thêm giảng viên");
    expect(add.nextElementSibling?.textContent).toBe("Nhập danh sách");
    act(() => add.click());
    const form = document.querySelector<HTMLFormElement>('[role="dialog"] form')!;
    expect(form.checkValidity()).toBe(false);
    for (const [key, value] of Object.entries(teacher)) {
      form.querySelector<HTMLInputElement>(`[name="${key}"]`)!.value = value;
    }
    expect(form.checkValidity()).toBe(true);
    async function submit() {
      await act(async () => {
        form.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      });
      // React Query schedules observer notifications after the request settles.
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    }
    await submit();
    expect(api.post).toHaveBeenCalledWith("/admin/academic/teachers", teacher, { silent: true });
    expect(form.querySelector('[role="alert"]')?.textContent).toContain("Mã giảng viên đã tồn tại");
    expect(new FormData(form).get("name")).toBe(teacher.name);
    form.querySelector<HTMLInputElement>('[name="code"]')!.value = "GV-02";
    await submit();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(container.querySelector("tbody")?.textContent).toContain(teacher.name);
    expect(container.querySelector("tbody")?.textContent).toContain(teacher.phone);
  } finally {
    act(() => root.unmount());
    client.clear();
    container.remove();
  }
});

test("the directory separates current and previous classes and searches by phone", async () => {
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  const client = new QueryClient();
  jest.mocked(api.get).mockResolvedValue({
    data: [
      {
        id: "1",
        name: "Nguyễn Hà",
        phone: "0901234567",
        assignments: [
          { id: "a", code: "HP1", state: "ACTIVE" },
          { id: "b", code: "HP2", state: "UPCOMING" },
          { id: "c", code: "HP3", state: "NO_SCHEDULE" },
          { id: "d", code: "HP4", state: "COMPLETED" }
        ]
      },
      { id: "2", name: "Trần An", phone: null, assignments: [] }
    ]
  });
  try {
    await act(async () => {
      root.render(createElement(QueryClientProvider, { client }, createElement(TeachersPage)));
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const [first, second] = container.querySelectorAll("tbody tr");
    const cells = first.querySelectorAll("td");
    expect(cells[2].textContent).toBe("0901234567");
    expect(cells[3].querySelector("summary")?.textContent).toBe("3 lớp");
    expect(Array.from(cells[3].querySelectorAll("a"), (link) => link.textContent)).toEqual(["HP1", "HP2", "HP3"]);
    expect(cells[4].querySelector("a")?.getAttribute("to")).toBe("/admin/course-classes/d");
    expect(Array.from(second.querySelectorAll("td"), (cell) => cell.textContent).slice(2, 5)).toEqual(["—", "0", "0"]);

    const search = container.querySelector<HTMLInputElement>('input[type="search"]')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(search, "0901");
      search.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(container.querySelectorAll("tbody tr")).toHaveLength(1);
    expect(container.querySelector("tbody")?.textContent).toContain("Nguyễn Hà");
  } finally {
    act(() => root.unmount());
    client.clear();
    container.remove();
  }
});
