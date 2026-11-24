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
  ScanFace,
  Upload,
  Users
} from "lucide-react";
import { Link } from "react-router-dom";

import { PortalHero } from "@/components/common/portal-hero";
import { Button } from "@/components/ui/button";

import "./admin-overview.css";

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
  {
    key: "students",
    label: "Sinh viên",
    icon: GraduationCap,
    to: "/admin/students",
    tone: "text-brand-700"
  },
  { key: "teachers", label: "Giảng viên", icon: Users, to: "/admin/teachers", tone: "text-gold-700" },
  {
    key: "classes",
    label: "Lớp học phần",
    icon: BookOpen,
    to: "/admin/course-classes",
    tone: "text-slate-600"
  },
  {
    key: "schedules",
    label: "Buổi học",
    icon: CalendarDays,
    to: "/admin/import-timetable",
    tone: "text-brand-700"
  }
] as const;

const actions = [
  { to: "/admin/import-students", label: "Nhập sinh viên", detail: "Hồ sơ và thông tin lớp", icon: GraduationCap },
  {
    to: "/admin/import-timetable",
    label: "Nhập thời khóa biểu",
    detail: "Buổi học, giảng viên và phòng",
    icon: CalendarDays
  },
  {
    to: "/admin/enrollment-sync",
    label: "Đồng bộ đăng ký học",
    detail: "Danh sách sinh viên theo lớp",
    icon: RefreshCw
  },
  { to: "/admin/import-faces", label: "Đăng ký khuôn mặt", detail: "Nhập hồ sơ nhận diện hàng loạt", icon: ScanFace },
  { to: "/admin/reports", label: "Báo cáo điểm danh", detail: "Tra cứu và xuất Excel", icon: ArrowDownToLine }
];

const dateFormat = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });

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
  const refreshing = stats.isFetching || history.isFetching;

  return (
    <div className="admin-overview workspace-page">
      <div className="workspace-overview">
        <PortalHero
          eyebrow="Quản trị học vụ"
          title="Tổng quan hệ thống"
          description="Theo dõi quy mô đào tạo, cập nhật danh sách lớp và quản lý dữ liệu điểm danh."
          actions={
            <>
              <Button asChild className="border-white bg-white text-brand-900 hover:bg-brand-50">
                <Link to="/admin/import-timetable">
                  <Upload aria-hidden="true" />
                  Nhập dữ liệu
                </Link>
              </Button>
              <Button
                variant="outline"
                className="border-white/45 bg-transparent text-white hover:bg-white/15 hover:text-white"
                aria-label="Làm mới thống kê"
                disabled={refreshing}
                onClick={() => {
                  void stats.refetch();
                  void history.refetch();
                }}
              >
                <RefreshCw aria-hidden="true" className={refreshing ? "motion-safe:animate-spin" : ""} />
                Làm mới
              </Button>
            </>
          }
        />
        <section aria-label="Thống kê hệ thống" aria-busy={stats.isPending} className="admin-metric-grid">
          {metrics.map(({ key, label, icon: Icon, to, tone }) => (
            <Link
              key={key}
              to={to}
              aria-label={`Xem ${label.toLocaleLowerCase("vi")}, ${stats.data?.[key]?.toLocaleString("vi-VN") ?? "chưa có thống kê"}`}
              className="admin-metric group"
            >
              <p className="flex items-center gap-2 text-xs font-medium text-slate-600">
                <Icon aria-hidden="true" className={`size-4 shrink-0 ${tone}`} strokeWidth={1.8} />
                {label}
              </p>
              <p className="mt-1.5 font-display text-[clamp(1.65rem,2.4vw,2rem)] leading-tight font-bold tracking-tight tabular-nums">
                {stats.data?.[key]?.toLocaleString("vi-VN") ?? "—"}
              </p>
              <ArrowUpRight
                aria-hidden="true"
                className="absolute right-4 bottom-4 size-4 text-slate-400 group-hover:text-primary"
              />
            </Link>
          ))}
        </section>
      </div>
      {stats.isError && (
        <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          Không tải được thống kê. Chọn Làm mới để thử lại.
        </p>
      )}
      <div className="workspace-columns">
        <section className="workspace-panel" aria-labelledby="recent-imports">
          <div className="workspace-panel-heading min-h-16 flex-wrap py-2">
            <h2 id="recent-imports" className="font-display text-base font-bold tracking-tight">
              Lịch sử nhập gần đây
            </h2>
            <Link
              to="/admin/import-history"
              className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
            >
              Xem tất cả <ChevronRight aria-hidden="true" className="size-3.5" />
            </Link>
          </div>
          {history.isPending ? (
            <p role="status" className="border-y p-6 text-sm text-muted-foreground">
              Đang tải lịch sử…
            </p>
          ) : history.isError ? (
            <p role="alert" className="border-y p-6 text-sm text-rose-700">
              Không tải được lịch sử.{" "}
              <button onClick={() => void history.refetch()} className="min-h-11 font-semibold underline">
                Thử lại
              </button>
            </p>
          ) : recent.length === 0 ? (
            <div className="grid justify-items-center border-y px-5 py-10 text-center">
              <span className="mb-3 grid size-12 place-items-center rounded-2xl bg-gold-50 text-gold-700">
                <History aria-hidden="true" className="size-5" />
              </span>
              <p className="text-sm font-semibold">Chưa có tệp nào được nhập</p>
              <Link
                className="inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-primary hover:underline"
                to="/admin/import-timetable"
              >
                Nhập thời khóa biểu <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <ul className="divide-y border-y">
              {recent.map((item) => (
                <li key={item.id} className="admin-activity-row">
                  <span className="admin-file-icon grid size-8 place-items-center self-center rounded-lg bg-slate-100 text-slate-600">
                    <FileSpreadsheet aria-hidden="true" className="size-[18px]" strokeWidth={1.6} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-foreground" title={item.filename}>
                      {item.filename}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
                      <span>{ImportTypeLabel[item.type as keyof typeof ImportTypeLabel] ?? item.type}</span> ·
                      <time dateTime={item.createdAt}>{dateFormat.format(new Date(item.createdAt))}</time> ·
                      <span>{item.totalRows.toLocaleString("vi-VN")} dòng</span>
                    </p>
                  </div>
                  <span
                    className={`admin-import-status inline-flex items-center gap-1.5 text-[11px] font-semibold ${item.status === "ROLLED_BACK" ? "text-amber-800" : "text-emerald-800"}`}
                  >
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                    {item.status === "ROLLED_BACK"
                      ? "Đã hoàn tác"
                      : (ImportStatusLabel[item.status as keyof typeof ImportStatusLabel] ?? item.status)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-x-5 gap-y-2 bg-muted/50 px-(--panel-inset) py-3 text-xs text-muted-foreground">
            <span>
              <strong className="text-slate-700">{stats.data?.courses?.toLocaleString("vi-VN") ?? "—"}</strong> môn học
            </span>
            <span>
              <strong className="text-slate-700">{stats.data?.imports?.toLocaleString("vi-VN") ?? "—"}</strong> lần nhập
              dữ liệu
            </span>
          </div>
        </section>
        <aside className="workspace-panel" aria-labelledby="admin-actions">
          <div className="workspace-panel-heading min-h-16 py-2">
            <h2 id="admin-actions" className="font-display text-base font-bold tracking-tight">
              Thao tác nhanh
            </h2>
          </div>
          <nav aria-labelledby="admin-actions" className="border-t">
            <div className="divide-y">
              {actions.map(({ to, label, detail, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  className="group flex items-center gap-3 px-(--panel-inset) py-3 transition-colors hover:bg-muted hover:text-primary"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-800 group-hover:bg-brand-100">
                    <Icon aria-hidden="true" strokeWidth={1.7} className="size-[17px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold">{label}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
                  </div>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-slate-400 group-hover:text-primary"
                  />
                </Link>
              ))}
            </div>
          </nav>
        </aside>
      </div>
    </div>
  );
}

export function Component() {
  return <AdminDashboard />;
}
