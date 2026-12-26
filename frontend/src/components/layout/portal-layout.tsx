import { type CSSProperties, Fragment, type ReactNode, useEffect, useState } from "react";

import { useSidebarSizing } from "@/hooks/use-sidebar-sizing";
import type { NavItem } from "@/models/navigation";
import { logout } from "@/services/api/auth.service";
import { useCurrentUserStore } from "@/store/current-user.store";
import * as Dialog from "@radix-ui/react-dialog";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  Minus,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RotateCcw,
  X
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { AFaceBrand } from "@/components/common/aface-brand";

import { ChangePassword } from "./change-password";
import { WorkspaceSearch } from "./workspace-search";

interface PortalLayoutProps {
  children: ReactNode;
  nav: NavItem[];
  portalLabel: string;
  roleLabel: string;
}
export function PortalLayout({ children, nav, portalLabel, roleLabel }: PortalLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const {
    collapsed,
    setCollapsed,
    width,
    expandedWidth,
    minWidth,
    maxWidth,
    dragging,
    resizeTo,
    resetWidth,
    handleProps
  } = useSidebarSizing();
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [sizeMenuOpen, setSizeMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const user = useCurrentUserStore((state) => state.user);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const close = () => {
      if (desktop.matches) setMobileOpen(false);
      else {
        setOpenGroup(null);
        setSizeMenuOpen(false);
      }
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
        {active && !compact && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-gold-400" />}
      </Link>
    );
  };
  const sidebar = (compact = false, desktop = false) => (
    <>
      <div
        className={`workspace-sidebar-brand flex h-[70px] shrink-0 items-center border-b border-white/10 ${compact ? "justify-center px-3" : "px-6"}`}
      >
        <AFaceBrand light compact={compact} tagline={!desktop || expandedWidth >= 232} href={nav[0]?.path ?? "/"} />
      </div>

      <nav aria-label="Điều hướng chính" className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {nav.map((item, index) => (
          <Fragment key={item.path}>
            {item.section &&
              (compact ? (
                <div aria-hidden="true" className="mx-auto my-3 h-px w-5 bg-white/15" />
              ) : (
                <p
                  className={`px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/65 ${index === 0 ? "pt-5" : "pt-4"}`}
                >
                  {item.section}
                </p>
              ))}
            {item.children ? (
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
            )}
          </Fragment>
        ))}
      </nav>
      <div
        className={`flex shrink-0 items-center border-t border-white/10 py-3 ${compact ? "flex-col justify-center" : "gap-1 px-2"}`}
      >
        {!compact && (
          <>
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-gold-100 font-display text-xs font-bold text-gold-700"
            >
              {(user?.username || "AF").slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold">{user?.username ?? "Tài khoản"}</p>
              <p className="mt-0.5 truncate text-[11px] text-white/65">{roleLabel}</p>
            </div>
          </>
        )}
        {(user?.role === "ADMIN" || user?.role === "TEACHER" || user?.role === "STUDENT") && <ChangePassword />}
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Đăng xuất"
          title="Đăng xuất"
          className="grid size-11 shrink-0 place-items-center rounded-xl text-white/75 hover:bg-white/10 hover:text-white"
        >
          <LogOut aria-hidden="true" size={17} />
        </button>
      </div>
    </>
  );
  return (
    <div
      className="min-h-screen bg-background text-foreground"
      style={{ "--sidebar-width": `${width}px` } as CSSProperties}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:text-primary"
      >
        Bỏ qua điều hướng
      </a>
      <aside
        id="desktop-sidebar"
        className="workspace-sidebar fixed inset-y-0 left-0 z-40 hidden w-[var(--sidebar-width)] flex-col lg:flex"
      >
        {sidebar(collapsed, true)}
        <div
          role="separator"
          aria-label="Chiều rộng thanh bên"
          aria-orientation="vertical"
          aria-controls="desktop-sidebar"
          aria-valuemin={collapsed ? 80 : minWidth}
          aria-valuemax={maxWidth}
          aria-valuenow={width}
          aria-valuetext={`${width} pixel${collapsed ? ", đã thu gọn" : ""}`}
          aria-describedby="sidebar-resize-help"
          tabIndex={0}
          title="Kéo để đổi chiều rộng · Nhấp đúp để về mặc định"
          className={`workspace-sidebar-resizer ${dragging ? "is-dragging" : ""}`}
          {...handleProps}
          onDoubleClick={resetWidth}
        />
        <span id="sidebar-resize-help" className="sr-only">
          Kéo đường chia hoặc dùng phím mũi tên trái, phải để điều chỉnh. Nhấn Enter hoặc nhấp đúp để về mặc định. Nhấn
          Escape để hủy thao tác kéo.
        </span>
      </aside>
      <div className="min-h-screen min-w-0 lg:pl-[var(--sidebar-width)]">
        <header className="workspace-topbar sticky top-0 z-30">
          <div className="workspace-width flex h-[62px] items-center justify-between gap-3 sm:h-[70px]">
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
                className="hidden h-11 w-11 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-primary lg:grid"
              >
                {collapsed ? (
                  <PanelLeftOpen aria-hidden="true" className="h-5 w-5" />
                ) : (
                  <PanelLeftClose aria-hidden="true" className="h-5 w-5" />
                )}
              </button>
              <DropdownMenu.Root open={sizeMenuOpen} onOpenChange={setSizeMenuOpen}>
                <DropdownMenu.Trigger
                  aria-label="Tùy chỉnh chiều rộng thanh bên"
                  title="Tùy chỉnh chiều rộng thanh bên"
                  className="-ml-2 hidden h-11 w-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-primary lg:grid"
                >
                  <ChevronDown aria-hidden="true" className="h-4 w-4" />
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="start"
                    sideOffset={8}
                    collisionPadding={12}
                    className="z-50 w-64 rounded-2xl border bg-white p-2 text-foreground shadow-xl shadow-slate-950/10"
                  >
                    <DropdownMenu.Label className="px-3 py-2 text-xs font-semibold text-muted-foreground">
                      Chiều rộng: {width}px
                    </DropdownMenu.Label>
                    <DropdownMenu.Item
                      disabled={!collapsed && expandedWidth <= minWidth}
                      onSelect={() => resizeTo(expandedWidth - 16)}
                      className="sidebar-size-option"
                    >
                      <Minus aria-hidden="true" className="h-4 w-4" />
                      Thu hẹp
                    </DropdownMenu.Item>
                    <DropdownMenu.Item
                      disabled={!collapsed && expandedWidth >= maxWidth}
                      onSelect={() => resizeTo(expandedWidth + 16)}
                      className="sidebar-size-option"
                    >
                      <Plus aria-hidden="true" className="h-4 w-4" />
                      Mở rộng
                    </DropdownMenu.Item>
                    <DropdownMenu.Item onSelect={resetWidth} className="sidebar-size-option">
                      <RotateCcw aria-hidden="true" className="h-4 w-4" />
                      Về mặc định (248px)
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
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
                    className="workspace-sidebar fixed inset-y-0 left-0 z-[60] flex w-72 max-w-[90vw] flex-col overflow-hidden rounded-r-3xl shadow-xl"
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
              <div className="flex min-w-0 items-center gap-2 text-xs lg:border-l lg:pl-4">
                <Link
                  to={nav[0]?.path ?? "/"}
                  aria-label={portalLabel}
                  className="grid size-11 shrink-0 place-items-center rounded-lg sm:hidden"
                >
                  <img src="/aface-mark.svg" alt="" width={29} height={29} />
                </Link>
                <Link
                  to={nav[0]?.path ?? "/"}
                  className="hidden shrink-0 rounded text-muted-foreground hover:text-primary sm:inline"
                >
                  {portalLabel}
                </Link>
                <ChevronRight aria-hidden="true" className="hidden size-3.5 shrink-0 text-slate-400 sm:block" />
                <span className="truncate font-semibold">{current?.label ?? portalLabel}</span>
              </div>
            </div>
            <WorkspaceSearch nav={nav} />
          </div>
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          className="portal-content workspace-width pt-4 pb-10 outline-none sm:pt-5"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
