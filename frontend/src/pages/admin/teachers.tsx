import { DirectoryTable } from "./directory-table";

export default function TeachersPage() {
  return <DirectoryTable title="Giảng viên" description="Danh mục giảng viên và mã GV dùng để liên kết thời khóa biểu." endpoint="/admin/directory/teachers" detailBase="/admin/teachers" columns={[
    { key: "code", label: "Mã GV" }, { key: "name", label: "Họ tên" }, { key: "email", label: "Email" }, { key: "classCount", label: "Lớp phụ trách" }
  ]} />;
}
