import type { LucideIcon } from "lucide-react";
import { Calendar, Camera, FileUp, History, LayoutDashboard, MapPin, QrCode, Users } from "lucide-react";

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  children?: NavItem[];
}

export const adminNav: NavItem[] = [
  { label: "Tổng quan", path: "/admin", icon: LayoutDashboard },
  {
    label: "Nhập dữ liệu",
    path: "/admin/import",
    icon: FileUp,
    children: [
      { label: "Sinh viên", path: "/admin/import-students", icon: Users },
      { label: "Thời khóa biểu", path: "/admin/import-timetable", icon: Calendar },
      { label: "Đồng bộ thông tin", path: "/admin/enrollment-sync", icon: Users }
    ]
  },
  { label: "Lịch sử nhập", path: "/admin/import-history", icon: History },
  { label: "Phòng học", path: "/admin/rooms", icon: MapPin }
];

export const teacherNav: NavItem[] = [
  { label: "Lịch dạy", path: "/teacher", icon: Calendar },
  { label: "Phiên điểm danh", path: "/teacher/session", icon: QrCode }
];

export const studentNav: NavItem[] = [
  { label: "Lịch học", path: "/student", icon: Calendar },
  { label: "Điểm danh", path: "/student/attend", icon: QrCode },
  { label: "Đăng ký khuôn mặt", path: "/student/face-enroll", icon: Camera }
];
