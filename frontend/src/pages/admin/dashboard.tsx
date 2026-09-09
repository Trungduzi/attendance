import { useEffect, useState } from "react";

import axiosInstance from "@/services/api/axios";
import { BookOpen, Building, Calendar, GraduationCap, History, Users } from "lucide-react";
import { Link } from "react-router-dom";

interface Stats {
  teachers: number;
  students: number;
  courses: number;
  classes: number;
  schedules: number;
  imports: number;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    axiosInstance
      .get<Stats>("/admin/stats")
      .then(({ data }) => setStats(data))
      .catch(() => {});
  }, []);

  const cards = [
    { label: "Giáo viên", value: stats?.teachers ?? "-", icon: Users, color: "bg-blue-500" },
    { label: "Sinh viên", value: stats?.students ?? "-", icon: GraduationCap, color: "bg-green-500" },
    { label: "Môn học", value: stats?.courses ?? "-", icon: BookOpen, color: "bg-purple-500" },
    { label: "Lớp học phần", value: stats?.classes ?? "-", icon: Building, color: "bg-orange-500" },
    { label: "Lịch học", value: stats?.schedules ?? "-", icon: Calendar, color: "bg-pink-500" },
    { label: "Lần nhập", value: stats?.imports ?? "-", icon: History, color: "bg-teal-500" }
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Tổng quan</h1>
        <p className="text-sm text-muted-foreground">Thống kê hệ thống điểm danh</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{c.label}</p>
                <p className="mt-1 text-2xl font-bold">{c.value}</p>
              </div>
              <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${c.color} text-white`}>
                <c.icon className="h-5 w-5" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Thao tác nhanh</h2>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/admin/import-students"
            className="rounded-lg bg-primary px-5 py-3 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90"
          >
            Nhập sinh viên
          </Link>
          <Link
            to="/admin/import-timetable"
            className="rounded-lg bg-secondary px-5 py-3 text-sm font-medium text-secondary-foreground shadow hover:bg-secondary/80"
          >
            Nhập thời khóa biểu
          </Link>
          <Link
            to="/admin/enrollment-sync"
            className="rounded-lg bg-secondary px-5 py-3 text-sm font-medium text-secondary-foreground shadow hover:bg-secondary/80"
          >
            Đồng bộ thông tin
          </Link>
          <Link
            to="/admin/import-history"
            className="rounded-lg border bg-white px-5 py-3 text-sm font-medium shadow-sm hover:bg-muted"
          >
            Lịch sử nhập
          </Link>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Đúng luồng tài liệu: 2 tệp Excel (sinh viên + thời khóa biểu, giáo viên tự ánh xạ từ cột giáo viên) + 1 đồng
          bộ thông tin - Mỗi lần nhập được lưu để có thể hoàn tác
        </p>
      </div>
    </div>
  );
}

export function Component() {
  return <AdminDashboard />;
}
