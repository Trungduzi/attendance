import type { LucideIcon } from "lucide-react";
import { BarChart3, CalendarDays, Camera, FileSpreadsheet, GraduationCap, History, LayoutDashboard, MapPin, Settings2, Users } from "lucide-react";

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  children?: NavItem[];
}

export const adminNav: NavItem[] = [
  { label: "Tổng quan", path: "/admin", icon: LayoutDashboard },
  { label: "Sinh viên", path: "/admin/students", icon: GraduationCap },
  { label: "Giảng viên", path: "/admin/teachers", icon: Users },
  { label: "Lớp học phần", path: "/admin/course-classes", icon: CalendarDays },
  {
    label: "Nhập dữ liệu", path: "/admin/import", icon: FileSpreadsheet,
    children: [
      { label: "Sinh viên & lớp học phần", path: "/admin/import-students", icon: Users },
      { label: "Giảng viên", path: "/admin/import-teachers", icon: GraduationCap },
      { label: "Hồ sơ khuôn mặt", path: "/admin/import-faces", icon: Camera },
      { label: "Thời khóa biểu", path: "/admin/import-timetable", icon: CalendarDays },
      { label: "Khung giờ ca học", path: "/admin/import-lesson-times", icon: CalendarDays },
      { label: "Đồng bộ đăng ký học", path: "/admin/enrollment-sync", icon: FileSpreadsheet },
      { label: "Phòng học & GPS", path: "/admin/rooms", icon: MapPin }
    ]
  },
  { label: "Lịch sử nhập", path: "/admin/import-history", icon: History },
  { label: "Cấu hình điểm danh", path: "/admin/attendance-settings", icon: Settings2 },
  { label: "Báo cáo", path: "/admin/reports", icon: BarChart3 }
];

export const teacherNav: NavItem[] = [
  { label: "Lịch dạy", path: "/teacher", icon: CalendarDays },
  { label: "Lớp học phần", path: "/teacher/classes", icon: Users },
  { label: "Báo cáo lớp", path: "/teacher/reports", icon: BarChart3 }
];

export const studentNav: NavItem[] = [
  { label: "Lịch học", path: "/student", icon: CalendarDays },
  { label: "Điểm danh", path: "/student/attend", icon: FileSpreadsheet },
  { label: "Kiểm tra khuôn mặt", path: "/student/face-enroll", icon: Camera }
];
