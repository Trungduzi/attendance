import axiosInstance from "@/services/api/axios";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { Button } from "@/components/ui/button";

import { AcademicSelect, Field } from "./academic-ui";

type CourseClass = {
  id: string;
  code: string;
  courseCode: string;
  courseName: string;
  term: string | null;
  academicYear: string | null;
};

type Group = { courseYear: string; className: string };

// The empty URL value identifies students whose class or cohort is unassigned.
function optionValue(value: string | null) {
  return value === null ? "" : "=" + value;
}

export function StudentGroupFilters() {
  const [params, setParams] = useSearchParams();
  const year = params.get("courseYear");
  const className = params.get("className");
  const courseClassId = params.get("courseClassId");
  const courseClasses = useQuery({
    queryKey: ["admin", "directory", "course-class-options"],
    queryFn: async ({ signal }) => {
      const { data } = await axiosInstance.get<CourseClass[]>("/admin/directory/students/course-classes", { signal });
      return data;
    }
  });
  const groups = useQuery({
    queryKey: ["admin", "directory", "student-groups"],
    queryFn: async ({ signal }) => {
      const { data } = await axiosInstance.get<Group[]>("/admin/directory/students/groups", { signal });
      return data;
    }
  });
  const rows = groups.data ?? [];
  const years = new Set(rows.map((row) => row.courseYear));
  const classes = new Set(rows.filter((row) => year === null || row.courseYear === year).map((row) => row.className));
  if (year !== null) years.add(year);
  if (className !== null) classes.add(className);

  function change(key: keyof Group | "courseClassId", value: string) {
    const next = new URLSearchParams(params);
    if (value === "") next.delete(key);
    else next.set(key, value.slice(1));
    if (
      key === "courseYear" &&
      className !== null &&
      next.has(key) &&
      !rows.some((row) => row.courseYear === next.get(key) && row.className === className)
    ) {
      next.delete("className");
    }
    setParams(next);
  }

  function clear() {
    const next = new URLSearchParams(params);
    next.delete("courseYear");
    next.delete("courseClassId");
    next.delete("className");
    setParams(next);
  }

  return (
    <div className="border-b bg-muted/40 px-(--panel-inset) py-4">
      <div className="grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_2fr_auto]">
        <Field label="Khóa" id="directory-year">
          <AcademicSelect
            id="directory-year"
            value={optionValue(year)}
            onChange={(e) => change("courseYear", e.target.value)}
          >
            <option value="">Tất cả các khóa</option>
            {[...years].map((item) => (
              <option key={item} value={optionValue(item)}>
                {item || "Chưa xác định khóa"}
              </option>
            ))}
          </AcademicSelect>
        </Field>
        <Field label="Lớp hành chính" id="directory-class">
          <AcademicSelect
            id="directory-class"
            value={optionValue(className)}
            onChange={(e) => change("className", e.target.value)}
          >
            <option value="">Tất cả các lớp</option>
            {[...classes]
              .sort((a, b) => a.localeCompare(b, "vi", { numeric: true }))
              .map((item) => (
                <option key={item} value={optionValue(item)}>
                  {item || "Chưa xếp lớp"}
                </option>
              ))}
          </AcademicSelect>
        </Field>
        <Field label="Lớp học phần" id="directory-course-class">
          <AcademicSelect
            id="directory-course-class"
            value={optionValue(courseClassId)}
            onChange={(e) => change("courseClassId", e.target.value)}
          >
            <option value="">Tất cả các lớp học phần</option>
            {courseClassId && !courseClasses.data?.some((c) => c.id === courseClassId) && (
              <option value={optionValue(courseClassId)}>Lớp học phần đã chọn</option>
            )}
            {courseClasses.data?.map((c) => (
              <option key={c.id} value={optionValue(c.id)}>
                {[
                  c.code,
                  c.courseCode,
                  c.code.normalize("NFC").includes(c.courseName.normalize("NFC")) ? null : c.courseName,
                  c.term,
                  c.academicYear
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </option>
            ))}
          </AcademicSelect>
        </Field>
        <Button
          variant="outline"
          onClick={clear}
          disabled={year === null && className === null && courseClassId === null}
        >
          Xóa bộ lọc
        </Button>
      </div>
      {courseClasses.isError && (
        <p role="alert" className="mt-2 text-sm">
          Không tải được lớp học phần.{" "}
          <button className="underline" onClick={() => void courseClasses.refetch()}>
            Thử lại
          </button>
        </p>
      )}
      {courseClasses.isPending && (
        <p role="status" className="mt-2 text-sm">
          Đang tải lớp học phần…
        </p>
      )}
      {groups.isPending && (
        <p role="status" className="mt-2 text-sm">
          Đang tải danh sách lớp và khóa…
        </p>
      )}
      {groups.isError && (
        <p role="alert" className="mt-2 text-sm">
          Không tải được lớp và khóa.{" "}
          <button className="underline" onClick={() => void groups.refetch()}>
            Thử lại
          </button>
        </p>
      )}
    </div>
  );
}
