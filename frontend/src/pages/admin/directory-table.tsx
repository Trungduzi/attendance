import { useMemo, useState } from "react";

import axiosInstance from "@/services/api/axios";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Search } from "lucide-react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/common/page-sections";
import { Input } from "@/components/ui/input";

type Column = { key: string; label: string };
export function DirectoryTable({
  title,
  description,
  endpoint,
  columns,
  detailBase
}: {
  title: string;
  description: string;
  endpoint: string;
  columns: Column[];
  detailBase: string;
}) {
  const [query, setQuery] = useState("");
  const directory = useQuery({
    queryKey: ["admin", "directory", endpoint],
    queryFn: async ({ signal }) => {
      const { data } = await axiosInstance.get(endpoint, { signal });
      const rows = data.data ?? data;
      return Array.isArray(rows) ? (rows as Record<string, unknown>[]) : [];
    }
  });
  const loading = directory.isPending;
  const filtered = useMemo(
    () =>
      (directory.data ?? []).filter((row) => Object.values(row).join(" ").toLowerCase().includes(query.toLowerCase())),
    [directory.data, query]
  );
  return (
    <div>
      <PageHeader title={title} description={description} />
      <section className="workspace-panel">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b px-5 py-4">
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {loading ? (
              "Đang tải dữ liệu..."
            ) : (
              <>
                <span className="mr-1.5 rounded-md bg-gold-100 px-2 py-1 font-semibold text-gold-700">
                  {filtered.length}
                </span>{" "}
                bản ghi
              </>
            )}
          </p>
          <div className="relative w-full sm:w-80">
            <Search aria-hidden="true" className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
            <Input
              aria-label="Tìm kiếm danh mục"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="pl-10"
              placeholder="Tìm kiếm trong danh sách..."
            />
          </div>
        </div>
        <div>
          {directory.isError && (
            <p role="alert" className="border-b border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800">
              Không tải được danh mục.{" "}
              <button className="font-semibold underline" onClick={() => void directory.refetch()}>
                Thử lại
              </button>
            </p>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                {columns.map((column) => (
                  <th key={column.key} className="whitespace-nowrap px-5 py-3 font-bold">
                    {column.label}
                  </th>
                ))}
                <th className="px-5 py-3">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((row, index) => (
                <tr key={String(row.id ?? index)} className="hover:bg-slate-50">
                  {columns.map((column) => (
                    <td key={column.key} className="whitespace-nowrap px-5 py-4 text-slate-700">
                      {String(row[column.key] ?? "—")}
                    </td>
                  ))}
                  <td className="px-5 py-4">
                    <Link
                      to={detailBase + "/" + String(row.id)}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-xs font-semibold text-slate-600 transition hover:bg-brand-50 hover:text-primary"
                    >
                      Chi tiết
                      <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                    </Link>
                  </td>
                </tr>
              ))}
              {!loading && !directory.isError && filtered.length === 0 && (
                <tr>
                  <td colSpan={columns.length + 1} className="px-5 py-12 text-center text-slate-500">
                    Không tìm thấy dữ liệu phù hợp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
