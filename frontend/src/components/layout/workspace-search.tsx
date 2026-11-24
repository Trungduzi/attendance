import { useEffect, useRef, useState } from "react";

import type { NavItem } from "@/models/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowUpRight, Search, X } from "lucide-react";
import { Link } from "react-router-dom";

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();

export function WorkspaceSearch({ nav }: { nav: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const pages = nav.flatMap((item) => item.children ?? [item]);
  const filtered = pages.filter((item) => normalize(item.label).includes(normalize(query.trim())));
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setQuery("");
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  const changeOpen = (value: boolean) => {
    setOpen(value);
    if (!value) setQuery("");
  };
  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger
        ref={trigger}
        aria-label="Tìm trang trong AFace"
        className="flex h-11 w-11 shrink-0 items-center justify-center gap-2.5 rounded-xl border border-transparent text-muted-foreground transition-colors hover:text-foreground sm:w-60 sm:justify-start sm:border-border sm:bg-slate-50 sm:px-3 sm:hover:border-slate-300"
      >
        <Search aria-hidden="true" className="h-4 w-4 shrink-0" />
        <span className="hidden flex-1 whitespace-nowrap text-left text-xs sm:block">Tìm trang…</span>
        <kbd className="hidden rounded border bg-background px-1.5 py-0.5 text-[10px] sm:block">Ctrl K</kbd>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm" />
        <Dialog.Content
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            trigger.current?.focus();
          }}
          aria-describedby={undefined}
          className="fixed left-1/2 top-[12vh] z-[60] flex max-h-[76dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 flex-col overflow-hidden rounded-3xl border bg-white shadow-2xl"
        >
          <Dialog.Title className="sr-only">Tìm trang trong AFace</Dialog.Title>
          <div className="flex items-center gap-3 border-b px-5 py-3">
            <Search aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Bạn muốn mở trang nào?"
              aria-label="Tên trang cần tìm"
              className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
            <Dialog.Close
              aria-label="Đóng tìm kiếm"
              className="grid h-11 w-11 place-items-center rounded-xl text-muted-foreground hover:bg-muted"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </Dialog.Close>
          </div>
          <div className="min-h-0 overflow-y-auto p-2">
            <p role="status" className="px-3 py-3 text-xs text-muted-foreground">
              {query ? `${filtered.length} trang phù hợp` : "Truy cập nhanh"}
            </p>
            {filtered.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => changeOpen(false)}
                className="group flex min-h-12 items-center gap-3 rounded-xl px-3 py-3 text-sm hover:bg-brand-50 hover:text-primary"
              >
                <item.icon
                  aria-hidden="true"
                  className="h-[18px] w-[18px] text-muted-foreground group-hover:text-primary"
                />
                <span className="flex-1">{item.label}</span>
                <ArrowUpRight aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
              </Link>
            ))}
            {filtered.length === 0 && (
              <p className="px-3 pb-6 text-sm text-muted-foreground">Thử tìm bằng tên ngắn hơn, ví dụ “lịch”.</p>
            )}
          </div>
          <div className="border-t bg-background px-5 py-3 text-xs text-muted-foreground">
            Dùng Tab để chọn trang · Esc để đóng
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
