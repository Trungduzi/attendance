import { Outlet } from "react-router-dom";

import { PortalLayout } from "@/components/layout/portal-layout";
import { studentNav } from "@/models/navigation";

export default function StudentLayout() {
  return <PortalLayout nav={studentNav} portalLabel="Cổng sinh viên" roleLabel="Sinh viên"><Outlet /></PortalLayout>;
}
