import { Link } from "react-router-dom";

import { AddTeacher } from "./add-teacher";
import { type Assignment, assignmentGroup } from "./directory-assignments";
import { DirectoryTable } from "./directory-table";
import "./teachers.css";

function TeacherClasses({ classes }: { classes: Assignment[] }) {
  if (!classes.length) return "0";
  const links = classes.map((item) => (
    <Link
      key={item.id}
      to={`/admin/course-classes/${item.id}`}
      title={[item.courseName, item.term, item.academicYear].filter(Boolean).join(" · ")}
      className="inline-flex min-h-11 max-w-44 items-center whitespace-normal font-medium text-primary hover:underline [overflow-wrap:anywhere]"
    >
      {item.code}
    </Link>
  ));

  if (classes.length === 1)
    return (
      <div className="flex items-center gap-2">
        <span className="shrink-0">1 lớp ·</span>
        {links}
      </div>
    );
  return (
    <details>
      <summary className="w-fit cursor-pointer py-3 font-medium hover:text-primary">{classes.length} lớp</summary>
      <div className="flex flex-col items-start">{links}</div>
    </details>
  );
}

export default function TeachersPage() {
  return (
    <DirectoryTable
      title="Giảng viên"
      description="Tra cứu thông tin liên hệ và các lớp giảng viên đang hoặc đã phụ trách."
      endpoint="/admin/directory/teachers"
      detailBase="/admin/teachers"
      codeKey="code"
      addAction={<AddTeacher />}
      importPath="/admin/import-teachers"
      columns={[
        { key: "email", label: "Email" },
        { key: "phone", label: "Số điện thoại" },
        {
          key: "currentClasses",
          label: "Lớp đang phụ trách",
          render: (row) => <TeacherClasses classes={assignmentGroup(row.assignments ?? [], false)} />
        },
        {
          key: "completedClasses",
          label: "Lớp đã phụ trách",
          render: (row) => <TeacherClasses classes={assignmentGroup(row.assignments ?? [], true)} />
        }
      ]}
    />
  );
}
