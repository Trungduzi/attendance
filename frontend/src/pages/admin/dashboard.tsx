import { Link } from "react-router-dom";

export default function AdminDashboard() {
  return (
    <div className="p-6">
      <h1 className="mb-4 text-xl font-semibold">Admin Dashboard</h1>
      <div className="flex flex-wrap gap-4">
        <Link to="/admin/import-students" className="rounded bg-primary px-4 py-2 text-sm text-primary-foreground">
          Import SV Excel
        </Link>
        <Link to="/admin/import-timetable" className="rounded bg-secondary px-4 py-2 text-sm text-secondary-foreground">
          Import TKB Excel
        </Link>
        <Link to="/admin/enrollment-sync" className="rounded bg-secondary px-4 py-2 text-sm text-secondary-foreground">
          Đồng bộ Enrollment
        </Link>
        <Link to="/admin/import-history" className="rounded border px-4 py-2 text-sm">
          Lịch sử import & Rollback
        </Link>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">Đúng docx:3 - 2 Excel (SV + TKB, GV tự map từ cột Giáo viên) + 1 đồng bộ Enrollment - Mỗi lần import lưu DB để rollback</p>
      <p className="mt-4 text-sm text-muted-foreground">Quản lý import SV, TKB, Enrollment - docx:3.1</p>
    </div>
  );
}
export function Component() {
  return <AdminDashboard />;
}
