import { DirectoryTable } from "./directory-table";

export default function StudentsPage() {
  return (
    <DirectoryTable
      title="Sinh viên"
      description="Tra cứu hồ sơ sinh viên, lớp hành chính và số lớp học phần đã đăng ký."
      endpoint="/admin/directory/students"
      detailBase="/admin/students"
      codeKey="mssv"
      importPath="/admin/import-students"
      columns={[
        { key: "className", label: "Lớp hành chính" },
        { key: "courseYear", label: "Khóa" },
        { key: "email", label: "Email" },
        { key: "enrollmentCount", label: "Lớp học phần" }
      ]}
    />
  );
}
