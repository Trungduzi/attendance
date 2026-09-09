import { teacherNav } from "@/models/navigation";
import { logout } from "@/services/api/auth.service";
import { useCurrentUserStore } from "@/store/current-user.store";
import { LogOut } from "lucide-react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";

export default function TeacherLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useCurrentUserStore((s) => s.user);
  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };
  return (
    <div className="flex h-screen flex-col">
      <header className="flex h-14 items-center justify-between border-b bg-card px-4">
        <div className="font-semibold">AFace Teacher</div>
        <div className="flex items-center gap-3">
          <span className="text-sm">{user?.username}</span>
          <Button variant="ghost" size="sm" className="cursor-pointer" onClick={handleLogout}>
            <LogOut className="mr-1 h-4 w-4" /> Logout
          </Button>
        </div>
      </header>
      <div className="flex flex-1 overflow-hidden">
        <aside className="w-64 border-r bg-card p-4">
          <nav className="space-y-1">
            {teacherNav.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-2 rounded px-3 py-2 text-sm ${location.pathname === item.path ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            ))}
          </nav>
        </aside>
        <main className="flex-1 overflow-auto bg-background">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
