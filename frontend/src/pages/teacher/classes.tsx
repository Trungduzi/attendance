import { useMemo, useState } from "react";

import { ArrowUpRight, BookOpen, CalendarDays, ChevronRight, Search, Users } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { PageHeader } from "@/components/common/page-sections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { classLabels, useTeacherClasses } from "./class-data";
import type { ClassState } from "./class-data";
import { formatSchoolDate } from "./teacher-data";
import { ErrorNotice } from "./teacher-ui";

const tabs: ClassState[] = ["ACTIVE", "COMPLETED", "UPCOMING", "NO_SCHEDULE"];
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
    <div className="space-y-6">
      <PageHeader
        title="Lớp học phần"
        description="Không gian quản lý các lớp học của bạn. Theo dõi sinh viên và kết quả từng buổi."
      />
      <section className="workspace-panel">
        <nav aria-label="Phân loại lớp học" className="flex gap-1 overflow-x-auto border-b px-4 sm:px-5">
          {tabs.map((tab) => (
            <button
              key={tab}
              aria-pressed={state === tab}
              onClick={() => setParams({ state: tab })}
              className={`flex min-h-14 shrink-0 items-center gap-2 border-b-2 px-3 text-xs font-medium transition-colors ${state === tab ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            >
              {classLabels[tab]}{" "}
              <span className={`rounded-md px-1.5 py-0.5 text-[10px] ${state === tab ? "bg-brand-50" : "bg-muted"}`}>
                {classes.isPending || classes.isError ? "—" : counts[tab]}
              </span>
            </button>
          ))}
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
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
          <p className="text-xs leading-5 text-muted-foreground">
            {state === "ACTIVE"
              ? "Các lớp đang trong thời gian giảng dạy."
              : state === "COMPLETED"
                ? "Các lớp đã qua ngày học cuối cùng."
                : state === "UPCOMING"
                  ? "Các lớp chưa đến buổi học đầu tiên."
                  : "Các lớp được phân công, chưa có lịch học."}
          </p>
        </div>
      </section>
      {classes.isPending ? (
        <p role="status" className="workspace-panel p-8 text-center text-sm text-muted-foreground">
          Đang tải lớp học phần…
        </p>
      ) : classes.isError ? (
        <ErrorNotice error={classes.error} retry={() => void classes.refetch()} />
      ) : items.length === 0 ? (
        <div className="workspace-panel p-10 text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-[22px] bg-gold-50 text-gold-700">
            <BookOpen aria-hidden="true" strokeWidth={1.3} className="h-7 w-7" />
          </span>
          <h2 className="mt-4 font-semibold">
            {search.trim() ? "Không tìm thấy lớp phù hợp" : `Chưa có lớp ${classLabels[state].toLocaleLowerCase("vi")}`}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {search.trim()
              ? "Thử tìm bằng tên môn hoặc mã lớp khác."
              : "Kiểm tra nhóm khác hoặc liên hệ phòng Đào tạo nếu thiếu lịch."}
          </p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {items.map((item) => (
            <article key={item.id} className="workspace-panel flex flex-col">
              <div className="p-6">
                <div className="mb-5 flex items-center justify-between gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gold-100/70 text-gold-700">
                    <BookOpen aria-hidden="true" strokeWidth={1.5} className="h-5 w-5" />
                  </span>
                  <span className="rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-medium text-slate-600">
                    {classLabels[item.state]}
                  </span>
                </div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">{item.classCode}</p>
                <h2 className="font-display mt-2 text-xl font-bold tracking-tight">
                  {item.courseName || item.courseCode || "Lớp học phần"}
                </h2>
                <p className="mt-2 text-xs text-muted-foreground">{item.courseCode || "Chưa có mã môn"}</p>
                <div className="mt-6 grid gap-3 text-xs text-slate-600 sm:grid-cols-2">
                  <span className="flex items-center gap-2">
                    <Users aria-hidden="true" className="h-4 w-4 text-slate-400" />
                    {item.studentCount} sinh viên
                  </span>
                  <span className="flex items-center gap-2">
                    <CalendarDays aria-hidden="true" className="h-4 w-4 text-slate-400" />
                    {item.scheduleCount} buổi học
                  </span>
                </div>
              </div>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t bg-slate-50/70 px-6 py-3">
                <span className="text-[11px] text-muted-foreground">
                  {item.firstDate && item.lastDate
                    ? `${formatSchoolDate(item.firstDate)} – ${formatSchoolDate(item.lastDate)}`
                    : "Chưa có ngày học"}
                </span>
                <Button asChild variant="ghost" className="-mr-2 text-xs text-primary">
                  <Link to={`/teacher/classes/${item.id}?from=${state}`}>
                    Xem lớp học <ArrowUpRight aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
      <Button asChild variant="link" className="px-0 text-xs text-muted-foreground">
        <Link to="/teacher">
          Trở về lịch giảng dạy
          <ChevronRight aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}
