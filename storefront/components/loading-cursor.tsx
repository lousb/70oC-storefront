"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import s from "./loading-cursor.module.css";

// "Loading" floating beside the mouse from the moment an internal link is
// clicked (or the browser back / forward button is used) until 0.5s after
// the new page has arrived. Mouse / trackpad only.
const HIDE_AFTER_MS = 500;
const FAILSAFE_MS = 10000; // never stuck on if a navigation goes nowhere

export function LoadingCursor() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [visible, setVisible] = useState(false);
  const elRef = useRef<HTMLDivElement>(null);
  const pending = useRef(false);
  const usingMouse = useRef(true);

  // Follow the pointer (positioned directly, no re-render per move).
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      usingMouse.current = e.pointerType === "mouse";
      const el = elRef.current;
      if (el) el.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 14}px)`;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
    };
  }, []);

  // Start: internal link clicks and back / forward.
  useEffect(() => {
    let failsafe = 0;
    const start = () => {
      if (!usingMouse.current) return;
      pending.current = true;
      setVisible(true);
      clearTimeout(failsafe);
      failsafe = window.setTimeout(() => {
        pending.current = false;
        setVisible(false);
      }, FAILSAFE_MS);
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      // Same page (or just a #hash on it): nothing to load.
      if (url.pathname === location.pathname && url.search === location.search) return;
      start();
    };
    document.addEventListener("click", onClick);
    window.addEventListener("popstate", start);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("popstate", start);
      clearTimeout(failsafe);
    };
  }, []);

  // End: the new route has rendered -> hide 0.5s later.
  useEffect(() => {
    if (!pending.current) return;
    const t = window.setTimeout(() => {
      pending.current = false;
      setVisible(false);
    }, HIDE_AFTER_MS);
    return () => clearTimeout(t);
  }, [pathname, searchParams]);

  return (
    <div ref={elRef} className={s.cursor} data-visible={visible} aria-hidden="true">
      Loading
    </div>
  );
}
