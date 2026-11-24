import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

const DEFAULT_WIDTH = 248;
const MIN_WIDTH = 200;
const MAX_WIDTH = 420;
const COLLAPSED_WIDTH = 80;
const WIDTH_KEY = "aface:sidebar-width";
const COLLAPSED_KEY = "aface:sidebar-collapsed";
const clamp = (value: number, max: number) => Math.max(MIN_WIDTH, Math.min(max, Math.round(value)));
const viewportLimit = () =>
  typeof window === "undefined" ? MAX_WIDTH : Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, window.innerWidth - 640));

interface DragState {
  pointerId: number;
  element: HTMLDivElement;
  startX: number;
  startWidth: number;
  preferredWidth: number;
  collapsed: boolean;
}

export function useSidebarSizing() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSED_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [preferredWidth, setPreferredWidth] = useState(() => {
    try {
      const stored = localStorage.getItem(WIDTH_KEY);
      const value = stored === null ? DEFAULT_WIDTH : Number(stored);
      return Number.isFinite(value) && value > 0 ? clamp(value, MAX_WIDTH) : DEFAULT_WIDTH;
    } catch {
      return DEFAULT_WIDTH;
    }
  });
  const [maxWidth, setMaxWidth] = useState(viewportLimit);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<DragState | null>(null);
  const expandedWidth = Math.min(preferredWidth, maxWidth);
  const width = collapsed ? COLLAPSED_WIDTH : expandedWidth;

  const endDrag = useCallback((cancel = false) => {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    if (cancel) {
      setPreferredWidth(current.preferredWidth);
      setCollapsed(current.collapsed);
    }
    if (current.element.hasPointerCapture(current.pointerId)) current.element.releasePointerCapture(current.pointerId);
    setDragging(false);
  }, []);

  useEffect(() => {
    if (dragging) return;
    try {
      localStorage.setItem(WIDTH_KEY, String(preferredWidth));
      localStorage.setItem(COLLAPSED_KEY, String(collapsed));
    } catch {
      /* Resizing still works when browser storage is unavailable. */
    }
  }, [collapsed, preferredWidth, dragging]);

  useEffect(() => {
    if (!dragging) return;
    document.documentElement.classList.add("sidebar-is-resizing");
    return () => document.documentElement.classList.remove("sidebar-is-resizing");
  }, [dragging]);

  useEffect(() => {
    const resize = () => {
      setMaxWidth(viewportLimit());
      if (window.innerWidth < 1024) endDrag();
    };
    const blur = () => endDrag();
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" && drag.current) {
        event.preventDefault();
        endDrag(true);
      }
    };
    window.addEventListener("resize", resize);
    window.addEventListener("blur", blur);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("blur", blur);
      window.removeEventListener("keydown", escape);
      const current = drag.current;
      drag.current = null;
      if (current?.element.hasPointerCapture(current.pointerId))
        current.element.releasePointerCapture(current.pointerId);
    };
  }, [endDrag]);

  const resizeTo = (next: number) => {
    endDrag();
    setCollapsed(false);
    setPreferredWidth(clamp(next, maxWidth));
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !event.isPrimary || drag.current) return;
    event.preventDefault();
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      element: event.currentTarget,
      startX: event.clientX,
      startWidth: width,
      preferredWidth,
      collapsed
    };
    setDragging(true);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const delta = event.clientX - current.startX;
    if (Math.abs(delta) < 3 || (current.collapsed && delta <= 0)) return;
    setCollapsed(false);
    setPreferredWidth(clamp(current.startWidth + delta, maxWidth));
  };
  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId === event.pointerId) endDrag();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const values: Record<string, number> = {
      ArrowLeft: expandedWidth - 16,
      ArrowRight: collapsed ? expandedWidth : expandedWidth + 16,
      Home: MIN_WIDTH,
      End: maxWidth,
      Enter: DEFAULT_WIDTH
    };
    if (!(event.key in values)) return;
    event.preventDefault();
    if (collapsed && event.key === "ArrowLeft") return;
    resizeTo(values[event.key]);
  };

  return {
    collapsed,
    setCollapsed,
    width,
    expandedWidth,
    minWidth: MIN_WIDTH,
    maxWidth,
    dragging,
    resizeTo,
    resetWidth: () => resizeTo(DEFAULT_WIDTH),
    handleProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onLostPointerCapture: onPointerEnd,
      onKeyDown
    }
  };
}
