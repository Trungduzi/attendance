import { useState } from "react";

import { adminNav } from "@/models/navigation";
import { logout } from "@/services/api/auth.service";
import { useCurrentUserStore } from "@/store/current-user.store";
import { Bell, ChevronDown, LayoutDashboard, LogOut, Settings, User } from "lucide-react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";

export default function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useCurrentUserStore((s) => s.user);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({ Import: true });

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const toggleGroup = (label: string) => setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));

  return (
    <div className="flex h-screen flex-col bg-[#f8f9fb]">
      {/* Header */}
      <header className="flex h-16 items-center justify-between border-b bg-white px-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <LayoutDashboard className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold leading-none">AFace</div>
            <div className="text-xs text-muted-foreground">Attendance System</div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {/* Notification */}
          <button className="relative rounded-full p-2 hover:bg-muted">
            <Bell className="h-5 w-5 text-muted-foreground" />
            <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[11px] font-bold text-white ring-2 ring-white">
              5
            </span>
          </button>

          {/* User */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-3 rounded-full border bg-white px-2 py-1 pr-3 shadow-sm hover:bg-muted">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={`https://api.dicebear.com/7.x/initials/svg?seed=${user?.username ?? "Admin"}`} />
                  <AvatarFallback>{user?.username?.slice(0, 2).toUpperCase() ?? "AD"}</AvatarFallback>
                </Avatar>
                <div className="hidden text-left md:block">
                  <div className="text-sm font-medium leading-none">{user?.username ?? "Admin"}</div>
                  <div className="text-xs text-muted-foreground">{user?.role ?? "ADMIN"}</div>
                </div>
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="flex flex-col">
                  <span>{user?.username}</span>
                  <span className="text-xs font-normal text-muted-foreground">{user?.role}</span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="cursor-pointer">
                <User className="mr-2 h-4 w-4" /> Profile
              </DropdownMenuItem>
              <DropdownMenuItem className="cursor-pointer">
                <Settings className="mr-2 h-4 w-4" /> Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="cursor-pointer text-destructive focus:text-destructive"
                onClick={handleLogout}
              >
                <LogOut className="mr-2 h-4 w-4" /> Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className="flex w-64 flex-col border-r bg-white">
          <nav className="flex-1 space-y-1 overflow-auto p-3">
            {adminNav.map((item) => {
              const isActiveParent = location.pathname === item.path;
              const hasChildren = !!item.children?.length;
              const isOpen = openGroups[item.label] ?? true;

              if (hasChildren) {
                return (
                  <div key={item.path} className="space-y-1">
                    <button
                      onClick={() => toggleGroup(item.label)}
                      className="flex w-full items-center justify-between rounded px-2 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:bg-muted"
                    >
                      <span className="flex items-center gap-2">
                        <item.icon className="h-4 w-4" />
                        {item.label}
                      </span>
                      <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                    </button>
                    {isOpen && (
                      <div className="ml-2 space-y-1 border-l pl-2">
                        {item.children!.map((child) => {
                          const active = location.pathname === child.path;
                          return (
                            <Link
                              key={child.path}
                              to={child.path}
                              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition ${active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
                            >
                              <child.icon className="h-4 w-4" />
                              {child.label}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${isActiveParent ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="border-t p-3">
            <Button variant="ghost" className="w-full cursor-pointer justify-start" onClick={handleLogout}>
              <LogOut className="mr-2 h-4 w-4" /> Logout
            </Button>
          </div>
        </aside>

        {/* Body */}
        <main className="flex-1 overflow-auto bg-[#f8f9fb] p-6">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
