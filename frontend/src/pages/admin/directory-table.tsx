import { type ReactNode, useEffect, useMemo, useState } from "react";

import axiosInstance from "@/services/api/axios";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, FileUp, Search, Users } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { PageHeader } from "@/components/common/page-sections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { AddStudent } from "./add-student";
import type { Assignment } from "./directory-assignments";
import { StudentGroupFilters } from "./student-group-filters";

type DirectoryRow = Record<string, unknown> & { assignments?: Assignment[] };
type Column = { key: string; label: string; render?: (row: DirectoryRow) => ReactNode };
export function DirectoryTable({
  title,
  description,
  endpoint,
  columns,
  detailBase,
  codeKey,
  addAction,
  importPath
}: {
  title: string;
  description: string;
  endpoint: string;
  columns: Column[];
  detailBase: string;
  codeKey: string;
  addAction?: ReactNode;
  importPath: string;
}) {
  const [query, setQuery] = useState("");
  const [params] = useSearchParams();
  const isStudentDirectory = endpoint.endsWith("/students");
  const [searchTerm, setSearchTerm] = useState("");
  useEffect(() => {
    if (!isStudentDirectory) return;
    const timeout = window.setTimeout(() => setSearchTerm(query.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [query, isStudentDirectory]);
  const classFilter = isStudentDirectory ? params.get("className") : null;
  const yearFilter = isStudentDirectory ? params.get("courseYear") : null;
  const courseClassId = isStudentDirectory ? params.get("courseClassId") : null;
  const directory = useQuery({
    queryKey: ["admin", "directory", endpoint, searchTerm, classFilter, yearFilter, courseClassId],
    queryFn: async ({ signal }) => {
      const { data } = await axiosInstance.get(endpoint, {
        signal,
        params: isStudentDirectory
          ? { q: searchTerm, className: classFilter, courseYear: yearFilter, courseClassId }
          : undefined
      });
      const rows = data.data ?? data;
      return Array.isArray(rows) ? (rows as DirectoryRow[]) : [];
    }
  });
  const filtered = useMemo(() => {
    const rows = directory.data ?? [];
    const term = query.trim().toLowerCase();
    if (isStudentDirectory || !term) return rows;
    return rows.filter((row) =>
      [row.name, row[codeKey], row.email, row.phone].some((value) =>
        String(value ?? "")
          .toLowerCase()
          .includes(term)
      )
    );
  }, [directory.data, query, isStudentDirectory, codeKey]);

  return (
    <div className="workspace-page">
      <PageHeader
        title={title}
        description={description}
        actions={
          <div className="flex flex-wrap gap-2">
            {isStudentDirectory && !courseClassId && <AddStudent createOnly group={classFilter} year={yearFilter} />}
            {addAction}
            <Button asChild>
              <Link to={importPath}>
                <FileUp aria-hidden="true" />
                Nhập danh sách
              </Link>
            </Button>
          </div>
        }
      />
      <section className="workspace-panel" aria-label={`Danh sách ${title.toLowerCase()}`}>
        {isStudentDirectory && <StudentGroupFilters />}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b px-(--panel-inset) py-4">
          <div className="flex items-center gap-2.5">
            <Users className="size-[18px] text-slate-500" aria-hidden="true" />
            <h2 className="font-display text-base font-bold">
              {isStudentDirectory ? "Danh sách sinh viên" : "Danh sách hồ sơ"}
            </h2>
            {!directory.isPending && !directory.isError && (
              <span className="border-l pl-2.5 text-xs font-semibold tabular-nums text-slate-600" aria-live="polite">
                {filtered.length.toLocaleString("vi-VN")} {isStudentDirectory ? "sinh viên" : "hồ sơ"}
              </span>
            )}
          </div>
          <div className="relative w-full sm:w-72">
            <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
            <Input
              type="search"
              aria-label={
                isStudentDirectory
                  ? "Tìm sinh viên theo tên, MSSV, email hoặc lớp"
                  : "Tìm giảng viên theo tên, mã, email hoặc số điện thoại"
              }
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="pl-10"
              placeholder={isStudentDirectory ? "Nhập tên, MSSV, email hoặc lớp" : "Tìm tên, mã, email hoặc SĐT"}
            />
          </div>
        </div>
        {directory.isError && (
          <p role="alert" className="border-b border-rose-200 bg-rose-50 px-5 py-3 text-sm text-rose-800">
            Không tải được danh mục.{" "}
            <button className="min-h-11 font-semibold underline" onClick={() => void directory.refetch()}>
              Thử lại
            </button>
          </p>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]" data-directory={isStudentDirectory ? "students" : "teachers"}>
            <thead className="bg-muted text-xs font-semibold text-slate-600">
              <tr>
                <th scope="col" className="whitespace-nowrap px-(--panel-inset) py-3.5">
                  {title}
                </th>
                {columns.map((column) => (
                  <th scope="col" key={column.key} className="whitespace-nowrap px-4 py-3.5">
                    {column.label}
                  </th>
                ))}
                <th scope="col" className="relative">
                  <span className="sr-only">Xem hồ sơ</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((row, index) => {
                const name = String(row.name ?? "—");
                const detail = detailBase + "/" + String(row.id);
                return (
                  <tr key={String(row.id ?? index)} className="group hover:bg-muted/70">
                    <td className="whitespace-nowrap px-(--panel-inset) py-2">
                      <Link to={detail} className="inline-flex min-h-11 items-center gap-3 hover:text-primary">
                        <span>
                          <span className="block font-semibold">{name}</span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {String(row[codeKey] ?? "—")}
                          </span>
                        </span>
                      </Link>
                    </td>
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        data-label={column.label}
                        className="whitespace-nowrap px-4 py-2.5 text-slate-600"
                      >
                        {column.render ? column.render(row) : String(row[column.key] ?? "—")}
                      </td>
                    ))}
                    <td className="pr-3 text-right">
                      <Link
                        to={detail}
                        aria-label={`Chi tiết hồ sơ ${name}`}
                        className="inline-grid size-11 place-items-center rounded-xl text-slate-500 transition-colors hover:bg-brand-50 hover:text-primary"
                      >
                        <ChevronRight aria-hidden="true" className="size-4" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {directory.isPending && (
          <p role="status" className="px-5 py-10 text-center text-sm text-muted-foreground">
            Đang tải danh sách…
          </p>
        )}
        {!directory.isPending && !directory.isError && filtered.length === 0 && (
          <div className="grid justify-items-center gap-3 px-5 py-12 text-center text-sm text-muted-foreground">
            <Search aria-hidden="true" className="size-6" />
            <p>Không tìm thấy hồ sơ phù hợp.</p>
            {query && (
              <Button variant="outline" onClick={() => setQuery("")}>
                Xóa tìm kiếm
              </Button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
