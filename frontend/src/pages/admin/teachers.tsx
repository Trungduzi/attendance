import { AddTeacher } from "./add-teacher";
import { DirectoryTable } from "./directory-table";

export default function TeachersPage() {
  return (
    <DirectoryTable
      title="Giảng viên"
      description="Tra cứu mã giảng viên, thông tin liên hệ và số lớp đang phụ trách."
      endpoint="/admin/directory/teachers"
      detailBase="/admin/teachers"
      codeKey="code"
      addAction={<AddTeacher />}
      importPath="/admin/import-teachers"
      columns={[
        { key: "email", label: "Email" },
        { key: "classCount", label: "Lớp phụ trách" }
      ]}
    />
  );
}
