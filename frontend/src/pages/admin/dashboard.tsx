import { ImportStatusLabel, ImportTypeLabel } from "@/enums/import.enum";
import axiosInstance from "@/services/api/axios";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  FileSpreadsheet,
  GraduationCap,
  History,
  RefreshCw,
  Upload,
  Users
} from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";

interface Stats {
  teachers: number;
  students: number;
  courses: number;
  classes: number;
  schedules: number;
  imports: number;
}
interface ImportEntry {
  id: string;
  filename: string;
  type: string;
  createdAt: string;
  status: string;
  totalRows: number;
}
const metrics = [
  { key: "students", label: "Sinh viên", caption: "Hồ sơ trong hệ thống", icon: GraduationCap, to: "/admin/students" },
  { key: "teachers", label: "Giảng viên", caption: "Đội ngũ giảng dạy", icon: Users, to: "/admin/teachers" },
  { key: "classes", label: "Lớp học phần", caption: "Lớp được quản lý", icon: BookOpen, to: "/admin/course-classes" },
  {
    key: "schedules",
    label: "Buổi học",
    caption: "Đã có trong lịch",
    icon: CalendarDays,
    to: "/admin/import-timetable"
  }
] as const;
const actions = [
  {
    to: "/admin/import-students",
    label: "Nhập danh sách sinh viên",
    detail: "Sinh viên và lớp học phần",
    icon: GraduationCap
  },
  { to: "/admin/import-timetable", label: "Nhập thời khóa biểu", detail: "Lịch dạy và phòng học", icon: CalendarDays },
  { to: "/admin/enrollment-sync", label: "Đồng bộ đăng ký học", detail: "Cập nhật danh sách lớp", icon: RefreshCw },
  { to: "/admin/import-faces", label: "Hồ sơ khuôn mặt", detail: "Đăng ký nhận diện hàng loạt", icon: Users }
];
export default function AdminDashboard() {
  const stats = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: async ({ signal }) => (await axiosInstance.get<Stats>("/admin/stats", { signal })).data
  });
  const history = useQuery({
    queryKey: ["admin", "imports", ""],
    queryFn: async ({ signal }) => (await axiosInstance.get<ImportEntry[]>("/admin/imports", { signal })).data
  });
  const recent = [...(history.data ?? [])]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 5);
  return (
    <div className="space-y-6">
      <header className="page-heading flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="workspace-eyebrow">AFACE / QUẢN TRỊ</p>
          <h1 className="text-3xl font-bold">Tổng quan hệ thống</h1>
          <p className="mt-2 text-[13px] text-slate-500">Mọi dữ liệu cần thiết cho một ngày làm việc hiệu quả.</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            aria-label="Làm mới thống kê"
            disabled={stats.isFetching || history.isFetching}
            onClick={() => {
              void stats.refetch();
              void history.refetch();
            }}
          >
            <RefreshCw aria-hidden="true" className={stats.isFetching ? "animate-spin" : ""} />
            Làm mới
          </Button>
          <Button asChild>
            <Link to="/admin/import-timetable">
              <Upload aria-hidden="true" />
              Nhập dữ liệu
            </Link>
          </Button>
        </div>
      </header>
      {stats.isError && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          Không tải được thống kê. Vui lòng chọn Làm mới để thử lại.
        </p>
      )}
      <section aria-label="Thống kê hệ thống" className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
        {metrics.map(({ key, label, caption, icon: Icon, to }, index) => (
          <article key={key} className={`overview-metric ${index === 0 ? "is-featured" : ""}`}>
            <div className="relative z-[1] mb-5 flex items-center justify-between gap-2">
              <span
                className={`grid h-10 w-10 place-items-center rounded-xl ${index === 0 ? "bg-white/15" : index === 1 ? "bg-gold-100 text-gold-700" : "bg-slate-100 text-slate-600"}`}
              >
                <Icon aria-hidden="true" strokeWidth={1.6} className="h-5 w-5" />
              </span>
              <Link
                to={to}
                aria-label={`Xem ${label.toLocaleLowerCase("vi")}`}
                className={`-mr-2 grid h-11 w-11 place-items-center rounded-full transition-colors ${index === 0 ? "hover:bg-white/15" : "text-slate-400 hover:bg-muted hover:text-primary"}`}
              >
                <ArrowUpRight aria-hidden="true" className="h-[18px] w-[18px]" />
              </Link>
            </div>
            <p className="font-display relative z-[1] text-[38px] font-bold leading-none tracking-tight">
              {stats.data?.[key]?.toLocaleString("vi-VN") ?? "—"}
            </p>
            <p className="relative z-[1] mt-3 text-[13px] font-medium">{label}</p>
            <p className={`relative z-[1] mt-1 text-[11px] ${index === 0 ? "text-white/80" : "text-slate-500"}`}>
              {caption}
            </p>
          </article>
        ))}
      </section>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section className="workspace-panel" aria-labelledby="recent-imports">
          <div className="workspace-panel-heading">
            <div>
              <h2 id="recent-imports" className="font-display text-base font-bold">
                Hoạt động gần đây
              </h2>
              <p className="mt-1 text-xs text-slate-500">Theo dõi kết quả cập nhật dữ liệu</p>
            </div>
            <Link
              to="/admin/import-history"
              className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-primary"
            >
              Xem tất cả
              <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </div>
          {history.isPending ? (
            <p role="status" className="p-8 text-sm text-slate-500">
              Đang tải lịch sử…
            </p>
          ) : history.isError ? (
            <p role="alert" className="p-6 text-sm text-rose-700">
              Không tải được lịch sử.{" "}
              <button onClick={() => void history.refetch()} className="underline">
                Thử lại
              </button>
            </p>
          ) : recent.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <FileSpreadsheet aria-hidden="true" className="mx-auto mb-3 h-8 w-8 text-slate-300" />
              <p className="text-sm text-slate-500">Chưa có lần nhập dữ liệu nào.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3 font-medium">Tệp dữ liệu</th>
                    <th className="px-3 py-3 font-medium">Số dòng</th>
                    <th className="px-5 py-3 font-medium">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {recent.map((item) => (
                    <tr key={item.id}>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-50 text-slate-500">
                            <FileSpreadsheet aria-hidden="true" className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="max-w-56 truncate font-medium text-slate-700" title={item.filename}>
                              {item.filename}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-500">
                              {ImportTypeLabel[item.type as keyof typeof ImportTypeLabel] ?? item.type} ·{" "}
                              {new Date(item.createdAt).toLocaleDateString("vi-VN")}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-4 tabular-nums text-slate-500">{item.totalRows}</td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium ${item.status === "ROLLED_BACK" ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}
                        >
                          {ImportStatusLabel[item.status as keyof typeof ImportStatusLabel] ?? item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex flex-wrap gap-x-5 gap-y-2 border-t bg-slate-50/50 px-5 py-3 text-[11px] text-slate-500">
            <span>{stats.data?.courses ?? "—"} môn học trong hệ thống</span>
            <span>{stats.data?.imports ?? "—"} lần nhập dữ liệu</span>
          </div>
        </section>
        <aside className="space-y-4">
          <section className="workspace-panel p-5">
            <h2 className="font-display text-base font-bold">Bắt đầu từ đây</h2>
            <p className="mt-1 text-xs text-slate-500">Chuẩn bị dữ liệu học kỳ</p>
            <div className="mt-4 space-y-1">
              {actions.map(({ to, label, detail, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  className="group -mx-2 flex items-center gap-3 rounded-xl px-2 py-4 transition-colors hover:bg-slate-50"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold-50 text-gold-700">
                    <Icon aria-hidden="true" strokeWidth={1.6} className="h-4 w-4" />
                  </span>
                  <div className="flex-1">
                    <p className="text-xs font-medium text-slate-700 group-hover:text-primary">{label}</p>
                    <p className="mt-1 text-[11px] text-slate-500">{detail}</p>
                  </div>
                  <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 text-slate-300 group-hover:text-primary" />
                </Link>
              ))}
            </div>
          </section>
          <Link
            to="/admin/reports"
            className="workspace-quicklink flex items-center gap-3 rounded-[20px] border border-gold-400/30 bg-gold-100/70 p-5"
          >
            <ArrowDownToLine aria-hidden="true" className="h-5 w-5 shrink-0 text-gold-700" />
            <div className="flex-1">
              <p className="text-xs font-semibold text-gold-700">Báo cáo điểm danh</p>
              <p className="mt-1 text-[11px] text-slate-500">Tra cứu và xuất dữ liệu Excel</p>
            </div>
            <History aria-hidden="true" className="h-4 w-4 text-primary/60" />
          </Link>
        </aside>
      </div>
    </div>
  );
}
export function Component() {
  return <AdminDashboard />;
}
