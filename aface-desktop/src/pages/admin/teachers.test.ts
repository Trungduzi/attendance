/** @jest-environment jsdom */
import { act, createElement } from "react";

import api from "@/services/api/axios";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";

import TeachersPage from "./teachers";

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
  const teacher = { code: "GV-01", name: "Nguyễn Hà", email: "", password: "test-only-password" };
  jest
    .mocked(api.get)
    .mockResolvedValueOnce({ data: [] })
    .mockResolvedValue({
      data: [{ id: "1", code: "GV-02", name: teacher.name, classCount: 0 }]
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
  } finally {
    act(() => root.unmount());
    client.clear();
    container.remove();
  }
});
