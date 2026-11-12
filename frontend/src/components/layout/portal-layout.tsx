import { type ReactNode, useEffect, useState } from "react";

import type { NavItem } from "@/models/navigation";
import { logout } from "@/services/api/auth.service";
import { useCurrentUserStore } from "@/store/current-user.store";
import * as Dialog from "@radix-ui/react-dialog";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChevronDown, ChevronRight, LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { AFaceBrand } from "@/components/common/aface-brand";

import { WorkspaceSearch } from "./workspace-search";

const SIDEBAR_STORAGE_KEY = "aface:sidebar-collapsed";

interface PortalLayoutProps {
  children: ReactNode;
  nav: NavItem[];
  portalLabel: string;
  roleLabel: string;
}
export function PortalLayout({ children, nav, portalLabel, roleLabel }: PortalLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const user = useCurrentUserStore((state) => state.user);
  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
    } catch {
      /* The toggle still works when browser storage is unavailable. */
    }
  }, [collapsed]);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const close = () => {
      if (desktop.matches) setMobileOpen(false);
      else setOpenGroup(null);
    };
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);
  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };
  const isActive = (path: string) =>
    ["/admin", "/teacher", "/student"].includes(path)
      ? location.pathname === path
      : location.pathname === path || location.pathname.startsWith(`${path}/`);
  const current = nav.flatMap((item) => item.children ?? [item]).find((item) => isActive(item.path));
  const navLink = (item: NavItem, child = false, compact = false) => {
    const active = isActive(item.path);
    return (
      <Link
        key={item.path}
        to={item.path}
        aria-current={active ? "page" : undefined}
        title={compact ? item.label : undefined}
        onClick={() => setMobileOpen(false)}
        className={`workspace-nav-link ${child ? "workspace-nav-child" : ""} ${compact ? "workspace-nav-link-compact" : ""} ${active ? "is-active" : ""}`}
      >
        <item.icon aria-hidden="true" strokeWidth={1.7} className="h-[18px] w-[18px] shrink-0" />
        <span className={compact ? "sr-only" : "flex-1"}>{item.label}</span>
        {active && !compact && <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 opacity-70" />}
      </Link>
    );
  };
  const sidebar = (compact = false) => (
    <>
      <div
        className={`workspace-sidebar-brand flex h-[106px] shrink-0 items-center ${compact ? "justify-center px-3" : "px-6"}`}
      >
        <AFaceBrand light compact={compact} href={nav[0]?.path ?? "/"} />
      </div>

      <nav aria-label="Điều hướng chính" className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3">
        {compact ? (
          <div aria-hidden="true" className="mb-3 grid h-[15px] place-items-center">
            <span className="h-px w-6 bg-white/15" />
          </div>
        ) : (
          <p className="px-3 pb-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/60">
            Tổng quan & quản lý
          </p>
        )}
        {nav.map((item) =>
          item.children ? (
            compact ? (
              <DropdownMenu.Root
                key={item.path}
                open={openGroup === item.path}
                onOpenChange={(open) => setOpenGroup(open ? item.path : null)}
              >
                <DropdownMenu.Trigger
                  aria-label={item.label}
                  title={item.label}
                  className={`workspace-nav-link workspace-nav-link-compact w-full ${item.children.some((child) => isActive(child.path)) ? "is-active" : ""}`}
                >
                  <item.icon aria-hidden="true" strokeWidth={1.7} className="h-[18px] w-[18px] shrink-0" />
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    side="right"
                    align="start"
                    sideOffset={12}
                    collisionPadding={12}
                    className="z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] w-64 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border bg-white p-2 text-foreground shadow-xl shadow-slate-950/10"
                  >
                    <DropdownMenu.Label className="px-3 pb-3 pt-2 text-xs font-semibold text-muted-foreground">
                      {item.label}
                    </DropdownMenu.Label>
                    {item.children.map((child) => (
                      <DropdownMenu.Item key={child.path} asChild>
                        <Link
                          to={child.path}
                          aria-current={isActive(child.path) ? "page" : undefined}
                          className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-3 text-xs outline-none transition-colors focus:bg-brand-50 focus:text-primary ${isActive(child.path) ? "bg-brand-50 font-semibold text-primary" : "text-slate-600"}`}
                        >
                          <child.icon aria-hidden="true" strokeWidth={1.7} className="h-4 w-4 shrink-0" />
                          <span>{child.label}</span>
                        </Link>
                      </DropdownMenu.Item>
                    ))}
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            ) : (
              <details
                key={location.pathname + item.path}
                open={item.children.some((child) => isActive(child.path))}
                className="group/nav"
              >
                <summary className="workspace-nav-link list-none [&::-webkit-details-marker]:hidden">
                  <item.icon aria-hidden="true" strokeWidth={1.7} className="h-[18px] w-[18px] shrink-0" />
                  <span className="flex-1">{item.label}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className="h-3.5 w-3.5 transition-transform group-open/nav:rotate-180"
                  />
                </summary>
                <div className="mb-2 ml-5 border-l border-white/10 pl-2">
                  {item.children.map((child) => navLink(child, true))}
                </div>
              </details>
            )
          ) : (
            navLink(item, false, compact)
          )
        )}
      </nav>
    </>
  );
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:text-primary"
      >
        Bỏ qua điều hướng
      </a>
      <aside
        id="desktop-sidebar"
        className={`workspace-sidebar fixed inset-y-0 left-0 z-40 hidden flex-col lg:flex ${collapsed ? "w-20" : "w-[248px]"}`}
      >
        {sidebar(collapsed)}
      </aside>
      <div className={`min-h-screen min-w-0 ${collapsed ? "lg:pl-20" : "lg:pl-[248px]"}`}>
        <header className="workspace-topbar sticky top-0 z-30 flex h-[84px] items-center justify-between gap-3 px-4 sm:px-7 lg:px-9">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              aria-label={collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
              title={collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
              aria-expanded={!collapsed}
              aria-controls="desktop-sidebar"
              onClick={() => {
                setOpenGroup(null);
                setCollapsed((value) => !value);
              }}
              className="hidden h-11 w-11 shrink-0 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-white hover:text-primary lg:grid"
            >
              {collapsed ? (
                <PanelLeftOpen aria-hidden="true" className="h-5 w-5" />
              ) : (
                <PanelLeftClose aria-hidden="true" className="h-5 w-5" />
              )}
            </button>
            <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
              <Dialog.Trigger asChild>
                <button
                  aria-label="Mở menu"
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-foreground hover:bg-white lg:hidden"
                >
                  <Menu aria-hidden="true" className="h-5 w-5" />
                </button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm" />
                <Dialog.Content
                  aria-describedby={undefined}
                  className="workspace-sidebar fixed inset-y-0 left-0 z-[60] flex w-72 max-w-[90vw] flex-col shadow-xl"
                >
                  <Dialog.Title className="sr-only">Điều hướng {portalLabel}</Dialog.Title>
                  <Dialog.Close
                    aria-label="Đóng menu"
                    className="absolute right-1 top-1 grid h-11 w-11 place-items-center rounded-xl text-white/70 hover:text-white"
                  >
                    <X aria-hidden="true" className="h-4 w-4" />
                  </Dialog.Close>
                  {sidebar()}
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
            <div className="flex min-w-0 items-center gap-2 text-xs">
              <span className="hidden text-muted-foreground xl:inline">Không gian làm việc</span>
              <ChevronRight aria-hidden="true" className="hidden h-3.5 w-3.5 text-slate-400 xl:block" />
              <span className="truncate font-semibold">{current?.label ?? portalLabel}</span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-5">
            <WorkspaceSearch nav={nav} />
            <div className="flex items-center gap-3 sm:border-l sm:pl-5">
              <span className="grid h-10 w-10 place-items-center rounded-full border-2 border-white bg-gold-100 text-xs font-bold text-gold-700">
                {(user?.username || "AF").slice(0, 2).toUpperCase()}
              </span>
              <div className="hidden sm:block">
                <p className="max-w-28 truncate text-xs font-semibold">{user?.username ?? "Tài khoản"}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">{roleLabel}</p>
              </div>
              <button
                aria-label="Đăng xuất"
                title="Đăng xuất"
                onClick={handleLogout}
                className="grid h-11 w-11 place-items-center rounded-xl text-muted-foreground hover:bg-white hover:text-primary"
              >
                <LogOut aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          className="portal-content mx-auto w-full max-w-[1480px] px-4 pb-8 pt-5 outline-none sm:px-7 lg:px-9 lg:pt-6"
        >
          {children}
        </main>
        <footer className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-2 px-4 pb-6 text-[11px] text-muted-foreground sm:px-7 lg:px-9">
          <span className="font-display font-bold tracking-tight">
            AFace<span className="text-primary">.</span>{" "}
            <span className="ml-2 font-sans font-normal tracking-normal">Mỗi buổi học, một kết nối.</span>
          </span>
          <span>Không gian điểm danh thông minh</span>
        </footer>
      </div>
    </div>
  );
}
