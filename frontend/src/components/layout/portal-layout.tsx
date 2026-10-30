import { useState, type ReactNode } from "react";

import { logout } from "@/services/api/auth.service";
import { useCurrentUserStore } from "@/store/current-user.store";
import { Bell, LogOut, Menu, ShieldCheck, X } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import type { NavItem } from "@/models/navigation";

interface PortalLayoutProps {
  children: ReactNode;
  nav: NavItem[];
  portalLabel: string;
  roleLabel: string;
}

const roleDescription: Record<string, string> = {
  "Quản trị học vụ": "Thiết lập dữ liệu đầu kỳ và theo dõi vận hành",
  "Cổng giảng viên": "Quản lý buổi học và điểm danh theo lớp",
  "Cổng sinh viên": "Theo dõi lịch học và xác thực điểm danh"
};

function initials(value?: string) {
  return (value || "AF").slice(0, 2).toUpperCase();
}

export function PortalLayout({ children, nav, portalLabel, roleLabel }: PortalLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const user = useCurrentUserStore((state) => state.user);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const isActive = (path: string) => path === "/admin" || path === "/teacher" || path === "/student"
    ? location.pathname === path
    : location.pathname === path || location.pathname.startsWith(`${path}/`);

  const navigation = (
    <nav aria-label="Điều hướng chính" className="flex flex-1 flex-col gap-1 px-3 py-5">
      <p className="px-3 pb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Không gian làm việc</p>
      {nav.map((item) => {
        const activeParent = isActive(item.path) || item.children?.some((child) => isActive(child.path));
        const Icon = item.icon;
        if (item.children) {
          return <div key={item.label} className="mb-2"><div className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${activeParent ? "text-slate-950" : "text-slate-600"}`}><Icon aria-hidden="true" className="h-4 w-4" />{item.label}</div><div className="ml-5 border-l border-slate-200 py-1 pl-3">{item.children.map((child) => { const ChildIcon = child.icon; const active = isActive(child.path); return <Link key={child.path} to={child.path} onClick={() => setMobileOpen(false)} className={`mb-1 flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${active ? "bg-slate-900 font-semibold text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"}`}><ChildIcon aria-hidden="true" className="h-4 w-4" />{child.label}</Link>; })}</div></div>;
        }
        return <Link key={item.path} to={item.path} onClick={() => setMobileOpen(false)} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${activeParent ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"}`}><Icon aria-hidden="true" className="h-4 w-4" />{item.label}</Link>;
      })}
    </nav>
  );

  return <div className="min-h-screen bg-slate-50 text-slate-950">
    {mobileOpen && <button aria-label="Đóng menu" className="fixed inset-0 z-40 bg-slate-950/35 lg:hidden" onClick={() => setMobileOpen(false)} />}
    <aside className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
      <div className="flex h-[76px] items-center justify-between border-b border-slate-200 px-5"><Link to={nav[0]?.path ?? "/"} className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"><span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-900 text-white"><ShieldCheck aria-hidden="true" className="h-5 w-5" /></span><span><span className="block text-base font-bold tracking-tight">AFace</span><span className="block text-xs font-medium text-slate-500">Hệ thống điểm danh</span></span></Link><button className="grid h-11 w-11 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 lg:hidden" aria-label="Đóng menu" onClick={() => setMobileOpen(false)}><X aria-hidden="true" className="h-5 w-5" /></button></div>
      {navigation}
      <div className="m-3 rounded-2xl border border-slate-200 bg-slate-50 p-3"><p className="text-xs font-semibold text-slate-900">Cần hỗ trợ?</p><p className="mt-1 text-xs leading-5 text-slate-500">Liên hệ phòng Đào tạo khi dữ liệu lớp hoặc lịch học có thay đổi.</p></div>
    </aside>
    <div className="min-h-screen lg:pl-72"><header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8"><div className="flex min-w-0 items-center gap-3"><button className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 lg:hidden" aria-label="Mở menu" onClick={() => setMobileOpen(true)}><Menu aria-hidden="true" className="h-5 w-5" /></button><div className="min-w-0"><p className="truncate text-sm font-bold text-slate-950">{portalLabel}</p><p className="hidden truncate text-xs text-slate-500 sm:block">{roleDescription[portalLabel]}</p></div></div><div className="flex items-center gap-2 sm:gap-3"><button aria-label="Thông báo" className="relative grid h-11 w-11 place-items-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"><Bell aria-hidden="true" className="h-5 w-5" /><span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-sky-600 ring-2 ring-white" /></button><div className="hidden border-l border-slate-200 pl-3 sm:flex sm:items-center sm:gap-3"><span className="grid h-9 w-9 place-items-center rounded-full bg-sky-100 text-xs font-bold text-sky-800">{initials(user?.username)}</span><span className="max-w-36 truncate text-right"><span className="block text-sm font-semibold text-slate-900">{user?.username ?? "Tài khoản"}</span><span className="block text-xs text-slate-500">{roleLabel}</span></span></div><button aria-label="Đăng xuất" title="Đăng xuất" onClick={handleLogout} className="grid h-11 w-11 place-items-center rounded-xl text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"><LogOut aria-hidden="true" className="h-4 w-4" /></button></div></header><main className="mx-auto w-full max-w-[1440px] p-4 sm:p-6 lg:p-8"><a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-6 focus:top-6 focus:z-[60] focus:rounded-lg focus:bg-slate-900 focus:px-4 focus:py-2 focus:text-white">Bỏ qua điều hướng</a><div id="main-content">{children}</div></main></div>
  </div>;
}
