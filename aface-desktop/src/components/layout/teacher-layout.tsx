import { Outlet } from "react-router-dom";

import { PortalLayout } from "@/components/layout/portal-layout";
import { teacherNav } from "@/models/navigation";
import AssistantChat from "@/components/common/assistant-chat";
import { useCurrentUserStore } from "@/store/current-user.store";

export default function TeacherLayout() {
  const userId = useCurrentUserStore((state) => state.user?.id);
  return <><PortalLayout nav={teacherNav} portalLabel="Cổng giảng viên" roleLabel="Giảng viên"><Outlet /></PortalLayout><AssistantChat key={userId} role="TEACHER" /></>;
}
