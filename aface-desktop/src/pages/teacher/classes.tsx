import { useMemo, useState } from "react";

import { ArrowRight, BookOpen, CalendarDays, Search } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { PageHeader } from "@/components/common/page-sections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { classLabels, useTeacherClasses } from "./class-data";
import type { ClassState } from "./class-data";
import { formatSchoolDate } from "./teacher-data";
import { ErrorNotice } from "./teacher-ui";

const tabs: ClassState[] = ["ACTIVE", "COMPLETED", "UPCOMING", "NO_SCHEDULE"];
const emptyLabels: Record<ClassState, string> = {
  ACTIVE: "Chưa có lớp đang dạy",
  COMPLETED: "Chưa có lớp đã kết thúc",
  UPCOMING: "Chưa có lớp sắp bắt đầu",
  NO_SCHEDULE: "Không có lớp chờ xếp lịch"
};
export default function TeacherClassesPage() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const classes = useTeacherClasses();
  const requested = params.get("state") as ClassState | null;
  const state: ClassState = requested && tabs.includes(requested) ? requested : "ACTIVE";
  const counts = useMemo(
    () => Object.fromEntries(tabs.map((tab) => [tab, classes.data?.filter((item) => item.state === tab).length ?? 0])),
    [classes.data]
  );
  const items = (classes.data ?? []).filter(
    (item) =>
      item.state === state &&
      `${item.classCode} ${item.courseName ?? ""} ${item.courseCode ?? ""}`
        .toLocaleLowerCase("vi")
        .includes(search.trim().toLocaleLowerCase("vi"))
  );
  return (
    <div className="workspace-page">
      <PageHeader
        title="Lớp học phần"
        description="Tra cứu lớp được phân công, danh sách sinh viên và lịch học từng lớp."
        actions={
          <Button asChild variant="outline">
            <Link to="/teacher">
              <CalendarDays aria-hidden="true" />
              Lịch giảng dạy
            </Link>
          </Button>
        }
      />
      <section className="workspace-panel @container" aria-label="Danh sách lớp học phần">
        <nav
          aria-label="Phân loại lớp học"
          className="grid grid-cols-2 border-b bg-slate-50 @2xl:flex @2xl:flex-wrap @2xl:px-3"
        >
          {tabs.map((tab) => (
            <button
              key={tab}
              aria-pressed={state === tab}
              onClick={() => setParams({ state: tab })}
              className={`flex min-h-11 items-center justify-center gap-2 border-b-2 px-3 text-xs font-semibold transition-colors focus-visible:-outline-offset-2 @2xl:px-4 ${state === tab ? "border-primary bg-brand-50 text-brand-800" : "border-transparent text-muted-foreground hover:bg-white hover:text-foreground"}`}
            >
              {classLabels[tab]}{" "}
              <span className="text-xs font-medium tabular-nums">
                {classes.isPending || classes.isError ? "—" : counts[tab]}
              </span>
            </button>
          ))}
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5">
          <div className="relative w-full sm:max-w-xs">
            <label htmlFor="class-search" className="sr-only">
              Tìm lớp hoặc môn học
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground"
            />
            <Input
              id="class-search"
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã lớp, tên môn học..."
            />
          </div>
          {!classes.isPending && !classes.isError && (
            <p aria-live="polite" className="text-xs text-muted-foreground">
              {items.length} lớp học phần
            </p>
          )}
        </div>
        {classes.isPending ? (
          <p role="status" className="p-8 text-center text-sm text-muted-foreground">
            Đang tải lớp học phần…
          </p>
        ) : classes.isError ? (
          <ErrorNotice error={classes.error} retry={() => void classes.refetch()} />
        ) : items.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <BookOpen aria-hidden="true" strokeWidth={1.5} className="mx-auto size-6 text-muted-foreground" />
            <h2 className="mt-4 font-semibold">{search.trim() ? "Không tìm thấy lớp phù hợp" : emptyLabels[state]}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {search.trim()
                ? "Thử tìm bằng tên môn hoặc mã lớp khác."
                : "Kiểm tra nhóm khác hoặc liên hệ phòng Đào tạo nếu thiếu lịch."}
            </p>
          </div>
        ) : (
          <ul className="divide-y">
            {items.map((item) => (
              <li
                key={item.id}
                className="grid gap-x-5 gap-y-3 px-4 py-4 sm:px-5 @2xl:grid-cols-[minmax(0,1fr)_minmax(9rem,auto)_auto] @2xl:items-center"
              >
                <div className="min-w-0">
                  <p className="break-words text-xs font-semibold text-brand-800">{item.classCode}</p>
                  <h2 className="mt-1 break-words font-display text-base leading-snug font-bold">
                    {item.courseName || item.courseCode || "Lớp học phần"}
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {[item.courseCode, item.termLabel].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="text-xs leading-5 text-slate-600">
                  <p className="font-medium tabular-nums">
                    {item.studentCount} sinh viên · {item.scheduleCount} buổi học
                  </p>
                  <p className="text-muted-foreground">
                    {item.firstDate && item.lastDate
                      ? `${formatSchoolDate(item.firstDate)} – ${formatSchoolDate(item.lastDate)}`
                      : "Chưa có ngày học"}
                  </p>
                </div>
                <Button asChild variant="outline" className="w-fit text-xs">
                  <Link to={`/teacher/classes/${item.id}?from=${state}`}>
                    Xem lớp học <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
