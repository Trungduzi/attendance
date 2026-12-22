import { useDeferredValue } from "react";

import { ErrorNotice } from "@/pages/teacher/teacher-ui";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";

import { PageHeader } from "@/components/common/page-sections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { academicApi, academicRoot, useAcademicLookups } from "./academic-data";
import { AcademicEmpty, AcademicSelect, Field, Pager } from "./academic-ui";
import { AddStudent } from "./add-student";

export default function AdministrativeClassesPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const search = useDeferredValue(q);
  const cohort = params.get("cohort") || "";
  const page = Math.max(0, Number(params.get("page")) || 0);
  const lookup = useAcademicLookups();
  const result = useQuery({
    queryKey: ["academic", "administrative", search, cohort, page],
    queryFn: async ({ signal }) =>
      (
        await academicApi.get<{
          items: { className: string | null; courseYear: string | null; studentCount: number }[];
          total: number;
        }>(`${academicRoot}/administrative-classes`, { params: { q: search, cohort, page }, signal, silent: true })
      ).data
  });
  const change = (key: string, value: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set(key, value);
        if (key !== "page") next.delete("page");
        return next;
      },
      { replace: true }
    );
  return (
    <div className="workspace-page">
      <PageHeader
        title="Lớp hành chính"
        description="Sĩ số hồ sơ sinh viên theo lớp và khóa. Sinh viên trong một lớp hành chính có thể đăng ký nhiều lớp học phần khác nhau."
        actions={
          <div className="flex flex-wrap gap-2">
            <AddStudent />
            <Button asChild variant="outline">
              <Link to="/admin/course-classes">Lớp học phần & điểm danh</Link>
            </Button>
          </div>
        }
      />
      <section className="workspace-panel overflow-hidden">
        <div className="grid gap-4 border-b p-5 sm:grid-cols-2">
          <Field label="Tìm lớp hành chính" id="admin-class-search">
            <Input
              id="admin-class-search"
              value={q}
              onChange={(e) => change("q", e.target.value)}
              placeholder="VD: AT20A"
            />
          </Field>
          <Field label="Khóa sinh viên" id="admin-class-cohort">
            <AcademicSelect id="admin-class-cohort" value={cohort} onChange={(e) => change("cohort", e.target.value)}>
              <option value="">Tất cả khóa</option>
              {lookup.data?.cohorts.map((c) => (
                <option key={c.name}>{c.name}</option>
              ))}
            </AcademicSelect>
          </Field>
        </div>
        {result.isError && <ErrorNotice error={result.error} retry={() => void result.refetch()} />}
        {result.isPending ? (
          <AcademicEmpty>Đang tải lớp hành chính…</AcademicEmpty>
        ) : result.data?.items.length === 0 ? (
          <AcademicEmpty>Chưa có lớp phù hợp.</AcademicEmpty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="p-4">Lớp hành chính</th>
                  <th className="p-4">Khóa</th>
                  <th className="p-4">Sĩ số</th>
                  <th className="p-4">Danh sách</th>
                </tr>
              </thead>
              <tbody>
                {result.data?.items.map((c, i) => (
                  <tr key={i} className="border-t">
                    <td className="p-4 font-semibold">{c.className || "Chưa xếp lớp"}</td>
                    <td className="p-4">{c.courseYear || "Chưa xác định"}</td>
                    <td className="p-4 tabular-nums">{c.studentCount}</td>
                    <td className="p-4">
                      {c.className && <AddStudent group={c.className} year={c.courseYear} />}
                      <Button asChild variant="ghost">
                        <Link
                          to={`/admin/students?className=${encodeURIComponent(c.className || "")}&courseYear=${encodeURIComponent(c.courseYear || "")}`}
                        >
                          Xem sinh viên
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {result.data && (
          <Pager
            page={page}
            size={25}
            total={result.data.total}
            onPage={(n) => change("page", String(n))}
            busy={result.isFetching}
          />
        )}
      </section>
    </div>
  );
}
