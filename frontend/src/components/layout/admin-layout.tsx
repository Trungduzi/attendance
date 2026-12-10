import { Outlet } from "react-router-dom";

import { PortalLayout } from "@/components/layout/portal-layout";
import { adminNav } from "@/models/navigation";
import AdminAssistantChat from "@/pages/admin/assistant";
import { useCurrentUserStore } from "@/store/current-user.store";

export default function AdminLayout() {
  const userId = useCurrentUserStore((state) => state.user?.id);
  return <><PortalLayout nav={adminNav} portalLabel="Quản trị học vụ" roleLabel="Quản trị viên"><Outlet /></PortalLayout><AdminAssistantChat key={userId} /></>;
}
