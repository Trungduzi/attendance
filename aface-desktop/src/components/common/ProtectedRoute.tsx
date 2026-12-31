import { Navigate } from "react-router-dom";
import { useCurrentUserStore } from "@/store/current-user.store";

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const user = useCurrentUserStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export function RequireRole({ roles, children }: { roles: string[]; children: React.ReactNode }) {
  const user = useCurrentUserStore((s) => s.user);
  if (!user || !roles.includes(user.role)) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
