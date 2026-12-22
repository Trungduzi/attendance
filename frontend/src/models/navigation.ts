import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CalendarRange,
  Camera,
  FileSpreadsheet,
  ClipboardList,
  GraduationCap,
  History,
  LayoutDashboard,
  MapPin,
  Presentation,
  ScanLine,
  Settings2,
  Users
} from "lucide-react";

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  children?: NavItem[];
  section?: string;
}

export const adminNav: NavItem[] = [
  { label: "Tổng quan", path: "/admin", icon: LayoutDashboard, section: "Điều hành" },
  { label: "Giám sát điểm danh", path: "/admin/reports", icon: BarChart3 },
  { label: "Sinh viên", path: "/admin/students", icon: GraduationCap, section: "Quản lý đào tạo" },
  { label: "Giảng viên", path: "/admin/teachers", icon: Presentation },
  { label: "Lớp học phần", path: "/admin/course-classes", icon: BookOpen },
  { label: "Năm học & học kỳ", path: "/admin/academic-terms", icon: CalendarRange },
  { label: "Lớp hành chính", path: "/admin/administrative-classes", icon: Users },
  {
    label: "Nhập dữ liệu",
    path: "/admin/import",
    icon: FileSpreadsheet,
    section: "Dữ liệu & thiết lập",
    children: [
      { label: "Sinh viên & lớp hành chính", path: "/admin/import-administrative-students", icon: Users },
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
  { label: "Cấu hình điểm danh", path: "/admin/attendance-settings", icon: Settings2 }
];

export const teacherNav: NavItem[] = [
  { label: "Lịch dạy", path: "/teacher", icon: CalendarDays, section: "Giảng dạy" },
  { label: "Lớp học phần", path: "/teacher/classes", icon: BookOpen },
  { label: "Lịch sử mở điểm danh", path: "/teacher/attendance-history", icon: History },
  { label: "Báo cáo lớp", path: "/teacher/reports", icon: BarChart3 },
  { label: "\u0110\u01a1n v\u00e0 khi\u1ebfu n\u1ea1i", path: "/teacher/requests", icon: ClipboardList }
];

export const studentNav: NavItem[] = [
  { label: "Lịch học", path: "/student", icon: CalendarDays, section: "Học tập" },
  { label: "Điểm danh", path: "/student/attend", icon: ScanLine },
  { label: "Lịch sử điểm danh", path: "/student/attendance-history", icon: History },
  { label: "\u0110\u01a1n v\u00e0 khi\u1ebfu n\u1ea1i", path: "/student/requests", icon: ClipboardList },
  { label: "Kiểm tra khuôn mặt", path: "/student/face-enroll", icon: Camera }
];
