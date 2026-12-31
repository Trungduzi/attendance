import { Navigate } from "react-router-dom";
import { useCurrentUserStore } from "@/store/current-user.store";

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const user = useCurrentUserStore((s) => s.user);
  // accessToken chỉ ở memory 5p, reload sẽ mất -> điều hướng login, refresh sẽ không tự khôi phục nếu không có silent refresh
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export function RequireRole({ roles, children }: { roles: string[]; children: React.ReactNode }) {
  const user = useCurrentUserStore((s) => s.user);
  if (!user || !roles.includes(user.role)) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
