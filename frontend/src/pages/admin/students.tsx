import { DirectoryTable } from "./directory-table";

export default function StudentsPage() {
  return (
    <DirectoryTable
      title="Sinh viên"
      description="Chọn lớp hành chính hoặc lớp học phần để xem danh sách. Chọn cả hai để xem sinh viên thuộc lớp hành chính đã đăng ký lớp học phần đó."
      endpoint="/admin/directory/students"
      detailBase="/admin/students"
      codeKey="mssv"
      importPath="/admin/import-administrative-students"
      columns={[
        { key: "className", label: "Lớp hành chính" },
        { key: "courseYear", label: "Khóa" },
        { key: "email", label: "Email" },
        { key: "enrollmentCount", label: "Số lớp học phần" }
      ]}
    />
  );
}
