"use client";

import { useEffect } from "react";

// Feeds the page transition (styles/globals.css) two facts, as attributes
// on <html>, before each navigation's view transition starts:
//   data-nav-dir="forward" | "back"  so the motion runs the other way when
//                                    going back (browser back button too)
//   data-vt-to-home                  the destination is Home, where the
//                                    header / logo don't use the
//                                    difference blend
// Renders nothing.
export function NavDirection() {
  useEffect(() => {
    const root = document.documentElement;
    const stack: string[] = [location.pathname + location.search];
    let index = 0;

    const mark = (dir: "forward" | "back", path: string) => {
      root.dataset.navDir = dir;
      if (path === "/") root.setAttribute("data-vt-to-home", "");
      else root.removeAttribute("data-vt-to-home");
    };

    // Link clicks: forward.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank") return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      const key = url.pathname + url.search;
      if (key === stack[index]) return;
      stack.splice(index + 1, stack.length, key);
      index = stack.length - 1;
      mark("forward", url.pathname);
    };

    // Browser back / forward.
    const onPop = () => {
      const key = location.pathname + location.search;
      if (stack[index - 1] === key) {
        index -= 1;
        mark("back", location.pathname);
      } else if (stack[index + 1] === key) {
        index += 1;
        mark("forward", location.pathname);
      } else {
        mark("back", location.pathname);
      }
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop);
    };
  }, []);

  return null;
}
