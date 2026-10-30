import { Outlet } from "react-router-dom";

import { PortalLayout } from "@/components/layout/portal-layout";
import { teacherNav } from "@/models/navigation";

export default function TeacherLayout() {
  return <PortalLayout nav={teacherNav} portalLabel="Cổng giảng viên" roleLabel="Giảng viên"><Outlet /></PortalLayout>;
}
