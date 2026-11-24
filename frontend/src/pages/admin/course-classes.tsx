import { useDeferredValue, useState } from "react";

import { ErrorNotice } from "@/pages/teacher/teacher-ui";
import { ArrowUpRight, CalendarRange, Plus, Search, Users } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { PageHeader } from "@/components/common/page-sections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { AcademicClassForm } from "./academic-class-form";
import { termLabel, useAcademicClasses, useAcademicLookups, useTerms } from "./academic-data";
import { AcademicEmpty, AcademicSelect, AcademicStats, Field, Pager } from "./academic-ui";

export default function CourseClassesPage({ report = false }: { report?: boolean }) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const q = params.get("q") || "";
  const search = useDeferredValue(q);
  const page = Math.max(0, Number(params.get("page")) || 0);
  const year = params.get("year") || "";
  const termId = params.get("termId") || "";
  const terms = useTerms();
  const lookups = useAcademicLookups();
  const classes = useAcademicClasses({
    year,
    termId,
    q: search,
    teacherId: params.get("teacherId") || "",
    cohort: params.get("cohort") || "",
    state: params.get("state") || "",
    page
  });
  const change = (key: string, value: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key !== "page") next.delete("page");
        if (key === "year") next.delete("termId");
        return next;
      },
      { replace: true }
    );
  const stats = classes.data?.stats;
  return (
    <div className="workspace-page">
      <PageHeader
        title={report ? "Giám sát điểm danh" : "Lớp học phần"}
        description={
          report
            ? "Theo dõi toàn trường theo từng học kỳ. Chọn lớp để xem từng buổi, đối soát và điều chỉnh kết quả."
            : "Quản lý các lớp mở theo học kỳ, sĩ số và sinh viên học lại trong một nơi."
        }
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/admin/academic-terms">
                <CalendarRange />
                Năm học & học kỳ
              </Link>
            </Button>
            {!report && (
              <Button onClick={() => setCreating(true)}>
                <Plus />
                Mở lớp
              </Button>
            )}
          </>
        }
      />
      <section className="workspace-panel @container" aria-label="Danh sách lớp học phần">
        <AcademicStats
          items={[
            {
              label: "Lớp trong bộ lọc",
              value: stats?.classCount ?? "—",
              accent: true,
              note: "Mỗi lớp thuộc một học kỳ"
            },
            {
              label: "Lượt đăng ký đang học",
              value: stats?.enrollmentCount ?? "—",
              note: "Một sinh viên có thể học nhiều lớp"
            },
            {
              label: "Phiên đang mở",
              value: stats?.openCount ?? "—",
              note: `${stats?.missingCount ?? "—"} buổi đã qua chưa mở điểm danh`
            },
            {
              label: "Cảnh báo vắng",
              value: stats?.warningCount ?? "—",
              note: "Số sinh viên–lớp chạm ngưỡng đã cấu hình"
            }
          ]}
        />
        <div className="grid items-end gap-4 border-y px-(--panel-inset) py-4 @lg:grid-cols-2 @3xl:grid-cols-4">
          <Field label="Năm học" id="filter-year">
            <AcademicSelect id="filter-year" value={year} onChange={(e) => change("year", e.target.value)}>
              <option value="">Tất cả năm học</option>
              {[...new Set(terms.data?.map((t) => t.academicYear))].map((y) => (
                <option key={y}>{y}</option>
              ))}
            </AcademicSelect>
          </Field>
          <Field label="Học kỳ" id="filter-term">
            <AcademicSelect id="filter-term" value={termId} onChange={(e) => change("termId", e.target.value)}>
              <option value="">Tất cả học kỳ</option>
              {!year && <option value="legacy">Chưa phân kỳ</option>}
              {terms.data
                ?.filter((t) => !year || t.academicYear === year)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {year ? t.name : `${t.academicYear} · ${t.name}`}
                    {t.closed ? " · Đã khóa" : ""}
                  </option>
                ))}
            </AcademicSelect>
          </Field>
          <Field label="Giảng viên" id="filter-teacher">
            <AcademicSelect
              id="filter-teacher"
              value={params.get("teacherId") || ""}
              onChange={(e) => change("teacherId", e.target.value)}
            >
              <option value="">Tất cả giảng viên</option>
              {lookups.data?.teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </AcademicSelect>
          </Field>
          <Field label="Tình trạng" id="filter-state">
            <AcademicSelect
              id="filter-state"
              value={params.get("state") || ""}
              onChange={(e) => change("state", e.target.value)}
            >
              <option value="">Tất cả tình trạng</option>
              <option value="active">Đang quản lý</option>
              <option value="open">Đang điểm danh</option>
              <option value="warning">Có cảnh báo vắng</option>
              <option value="missing">Có buổi chưa mở điểm danh</option>
              <option value="archived">Đã lưu trữ</option>
            </AcademicSelect>
          </Field>
          <div className="@3xl:col-span-2">
            <Field label="Tìm lớp hoặc học phần" id="filter-search">
              <div className="relative">
                <Search aria-hidden="true" className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                <Input
                  id="filter-search"
                  className="pl-10"
                  placeholder="Mã lớp, mã học phần, tên môn…"
                  value={q}
                  onChange={(e) => change("q", e.target.value)}
                />
              </div>
            </Field>
          </div>
          <Field label="Khóa sinh viên" id="filter-cohort">
            <AcademicSelect
              id="filter-cohort"
              value={params.get("cohort") || ""}
              onChange={(e) => change("cohort", e.target.value)}
            >
              <option value="">Tất cả khóa</option>
              {lookups.data?.cohorts.map((c) => (
                <option key={c.name}>{c.name}</option>
              ))}
            </AcademicSelect>
          </Field>
          <Button className="justify-self-start" variant="ghost" onClick={() => setParams({})}>
            Xóa bộ lọc
          </Button>
        </div>
        <p className="border-b px-5 py-3 text-xs text-slate-500 sm:hidden">
          Vuốt ngang trong bảng để xem sĩ số và tình trạng điểm danh.
        </p>
        {(classes.isError || terms.isError || lookups.isError) && (
          <div className="p-5">
            <ErrorNotice
              error={classes.error || terms.error || lookups.error}
              retry={() => {
                void classes.refetch();
                void terms.refetch();
                void lookups.refetch();
              }}
            />
          </div>
        )}
        {classes.isPending ? (
          <AcademicEmpty>
            <span role="status">Đang tải danh sách lớp…</span>
          </AcademicEmpty>
        ) : classes.data && !classes.data.items.length ? (
          <AcademicEmpty>Chưa có lớp phù hợp. Điều chỉnh bộ lọc hoặc mở lớp cho học kỳ mới.</AcademicEmpty>
        ) : (
          classes.data && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-(--panel-inset) py-3">Lớp học phần</th>
                    <th className="px-4 py-3">Giảng viên</th>
                    <th className="px-4 py-3">Sĩ số</th>
                    <th className="px-4 py-3">Điểm danh</th>
                    <th className="px-4 py-3">Cần theo dõi</th>
                    <th className="relative px-4 py-3">
                      <span className="sr-only">Chi tiết</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {classes.data.items.map((c) => (
                    <tr key={c.id} className="border-t hover:bg-slate-50/70">
                      <td className="max-w-[300px] px-(--panel-inset) py-4">
                        <Link
                          to={`/admin/course-classes/${c.id}${report ? "?tab=matrix" : ""}`}
                          className="font-bold text-primary hover:underline"
                        >
                          {c.code}
                        </Link>
                        <p className="mt-1 font-medium">{c.courseName}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {termLabel(c)}
                          {c.archived ? " · Lưu trữ" : c.termClosed ? " · Đã khóa" : ""}
                        </p>
                      </td>
                      <td className="max-w-[190px] px-4 py-4 text-slate-600">
                        {c.teacherName || <span className="text-amber-800">Chưa phân công</span>}
                      </td>
                      <td className="px-4 py-4">
                        <p className="whitespace-nowrap font-semibold tabular-nums">
                          {c.studentCount}
                          <span className="font-normal text-slate-400">{c.capacity ? ` / ${c.capacity}` : " SV"}</span>
                        </p>
                        <p className="mt-1 text-xs text-slate-500">{c.retakeCount} học lại</p>
                      </td>
                      <td className="px-4 py-4">
                        <p className="whitespace-nowrap text-xs">
                          <b>{c.closedCount}</b> / {c.scheduleCount} buổi đã chốt
                        </p>
                        <div className="mt-2 h-1.5 w-28 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{
                              width: `${c.scheduleCount ? ((c.closedCount || 0) / c.scheduleCount) * 100 : 0}%`
                            }}
                          />
                        </div>
                        {c.openCount > 0 && (
                          <p className="mt-2 text-xs font-medium text-emerald-700">{c.openCount} phiên đang mở</p>
                        )}
                      </td>
                      <td className="px-4 py-4 text-xs">
                        <p className={c.warningCount ? "font-semibold text-rose-700" : "text-slate-500"}>
                          {c.warningCount || 0} cảnh báo vắng
                        </p>
                        {c.missingCount > 0 && (
                          <p className="mt-1 text-amber-800">{c.missingCount} buổi chưa điểm danh</p>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <Button asChild variant="ghost" size="icon">
                          <Link
                            aria-label={`Quản lý lớp ${c.code} ${termLabel(c)}`}
                            to={`/admin/course-classes/${c.id}${report ? "?tab=matrix" : ""}`}
                          >
                            <ArrowUpRight />
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
        {classes.data && (
          <Pager
            page={page}
            size={25}
            total={classes.data.total}
            busy={classes.isFetching}
            onPage={(n) => change("page", String(n))}
          />
        )}
      </section>
      {!report && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <p>Lớp học phần dùng để điểm danh; lớp hành chính dùng để quản lý sinh viên theo khóa.</p>
          <Button asChild variant="ghost">
            <Link to="/admin/administrative-classes">
              <Users />
              Xem lớp hành chính
            </Link>
          </Button>
        </div>
      )}
      {creating && (
        <AcademicClassForm
          initialTerm={termId !== "legacy" ? termId : ""}
          onClose={() => setCreating(false)}
          onSaved={(id) => navigate(`/admin/course-classes/${id}`)}
        />
      )}
    </div>
  );
}
