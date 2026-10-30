import { Outlet } from "react-router-dom";

import { PortalLayout } from "@/components/layout/portal-layout";
import { adminNav } from "@/models/navigation";

export default function AdminLayout() {
  return <PortalLayout nav={adminNav} portalLabel="Quản trị học vụ" roleLabel="Quản trị viên"><Outlet /></PortalLayout>;
}
