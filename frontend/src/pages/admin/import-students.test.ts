/** @jest-environment jsdom */
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

import ImportStudentsPage, { AdministrativeImport } from "./import-students";

jest.mock("@/services/api/axios", () => ({}));
jest.mock("@/pages/teacher/teacher-ui", () => ({}));
jest.mock("react-router-dom", () => ({ Link: "a" }));
jest.mock("@tanstack/react-query", () => ({
  useQuery: () => ({
    data: [
      { termId: "t1", courseCode: "A", code: "A1", archived: false },
      { termId: "t1", courseCode: "A", code: "A2", archived: true },
      { termId: "t2", courseCode: "A", code: "A3", archived: false },
      { termId: "t1", courseCode: "B", code: "B1", archived: false }
    ]
  }),
  useQueryClient: () => ({})
}));
jest.mock("./academic-data", () => ({
  useAcademicLookups: () => ({ data: { courses: [{ code: "A", name: "Course A" }, { code: "B", name: "Course B" }] } }),
  useTerms: () => ({ data: [{ id: "t1", academicYear: "2026", name: "HK1", closed: false }] })
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

function renderPage(page: typeof ImportStudentsPage) {
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  act(() => root.render(createElement(page)));
  function unmount() {
    act(() => root.unmount());
    container.remove();
  }
  return { container, unmount };
}

test("course fields and upload appear only while a term is selected", () => {
  const { container, unmount } = renderPage(ImportStudentsPage);
  const term = container.querySelector<HTMLSelectElement>("#import-term")!;
  expect(term.value).toBe("");
  expect(container.querySelector("input")).toBeNull();

  act(() => {
    term.value = "t1";
    term.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(container.querySelector('input[placeholder="Chọn học phần"]')).not.toBeNull();
  expect(container.querySelector('input[placeholder="Chọn lớp học phần"]')).not.toBeNull();
  const file = container.querySelector<HTMLInputElement>('input[type="file"]')!;
  act(() => {
    Object.defineProperty(file, "files", { value: [new File([], "students.xlsx")] });
    file.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(container.textContent).toContain("students.xlsx");

  act(() => {
    term.value = "";
    term.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(container.querySelector("input")).toBeNull();
  expect(container.textContent).not.toContain("students.xlsx");
  unmount();
});

function renderPickers() {
  const { container, unmount } = renderPage(ImportStudentsPage);
  const term = container.querySelector<HTMLSelectElement>("#import-term")!;
  act(() => {
    term.value = "t1";
    term.dispatchEvent(new Event("change", { bubbles: true }));
  });
  const course = () => container.querySelector<HTMLInputElement>('#import-course-code[role="combobox"]')!;
  const classCode = () => container.querySelector<HTMLInputElement>('#import-class-code[role="combobox"]')!;
  const options = () => Array.from(container.querySelectorAll<HTMLElement>('[role="listbox"] [role="option"]'));
  return { container, course, classCode, options, unmount };
}

function press(input: HTMLInputElement, key: string) {
  act(() => {
    input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  });
}

function enter(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

test("pickers separate existing codes from creation and filter classes by term and course", () => {
  const { container, course, classCode, options, unmount } = renderPickers();
  expect(classCode().disabled).toBe(true);
  act(() => course().click());
  expect(container.textContent).toContain("Học phần đã có trong hệ thống");
  expect(options()).toHaveLength(3);
  expect(options().at(-1)?.textContent).toContain("Tạo học phần mới");
  enter(course(), "course a");
  expect(options()).toHaveLength(2);
  expect(options()[0].textContent).toContain("Course A");
  act(() => options()[0].click());
  expect(course().value).toBe("A");
  expect(container.querySelector("output")?.textContent).toBe("Course A");
  expect(classCode().disabled).toBe(false);

  act(() => classCode().click());
  expect(container.textContent).toContain("Lớp đã có trong hệ thống");
  expect(options().map((option) => option.textContent)).toEqual(["A1", "Tạo lớp học phần mới"]);
  act(() => options()[0].click());
  expect(classCode().value).toBe("A1");
  expect(classCode().getAttribute("aria-expanded")).toBe("false");

  act(() => course().click());
  act(() => options()[1].click());
  expect(course().value).toBe("B");
  expect(classCode().value).toBe("");
  act(() => classCode().click());
  expect(options().map((option) => option.textContent)).toEqual(["B1", "Tạo lớp học phần mới"]);
  enter(classCode(), "B2");
  expect(options().map((option) => option.textContent)).toEqual(["Tạo lớp học phần mới"]);
  press(classCode(), "Escape");
  expect(classCode().getAttribute("aria-expanded")).toBe("false");
  expect(classCode().value).toBe("");

  press(classCode(), "ArrowDown");
  press(classCode(), "Enter");
  expect(classCode().value).toBe("B1");
  expect(classCode().getAttribute("aria-expanded")).toBe("false");
  unmount();
});

test("creation actions allow entering new course and class codes", () => {
  const { course, classCode, options, unmount } = renderPickers();
  act(() => course().click());
  act(() => options().at(-1)!.click());
  enter(course(), "C");
  expect(course().value).toBe("C");
  expect(course().getAttribute("aria-expanded")).toBe("false");
  expect(classCode().disabled).toBe(false);
  act(() => classCode().click());
  expect(options().map((option) => option.textContent)).toEqual(["Tạo lớp học phần mới"]);
  act(() => options()[0].click());
  enter(classCode(), "C1");
  expect(classCode().value).toBe("C1");
  expect(classCode().getAttribute("aria-expanded")).toBe("false");
  unmount();
});

test("administrative student import allows upload without a term", () => {
  const { container, unmount } = renderPage(AdministrativeImport);
  expect(container.querySelector("#import-term")).toBeNull();
  expect(container.querySelector('input[type="file"]')).not.toBeNull();
  unmount();
});
