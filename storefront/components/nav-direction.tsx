"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { runHeroTransition } from "../lib/hero-transition";

// Phones: product card -> product page uses its own hero transition
// (lib/hero-transition.ts) instead of the view-transition crossfade.

// Feeds the page transition (styles/globals.css) two facts, as attributes
// on <html>, before each navigation's view transition starts:
//   data-nav-dir="forward" | "back"  so the motion runs the other way when
//                                    going back (browser back button too)
//   data-vt-from-home / data-vt-to-home
//                                    leaving / arriving at Home, where the
//                                    header and logo don't use the
//                                    difference blend
// Renders nothing.
export function NavDirection() {
  const router = useRouter();

  useEffect(() => {
    const root = document.documentElement;
    const stack: string[] = [location.pathname + location.search];
    let index = 0;

    const mark = (dir: "forward" | "back", path: string, fromPath: string) => {
      root.dataset.navDir = dir;
      root.toggleAttribute("data-vt-to-home", path === "/");
      root.toggleAttribute("data-vt-from-home", fromPath === "/");
    };
    const pathOf = (key: string | undefined) => (key ?? "").split("?")[0];

    // Link clicks: forward.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank") return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      const key = url.pathname + url.search;
      if (key === stack[index]) return;
      const from = pathOf(stack[index]);
      stack.splice(index + 1, stack.length, key);
      index = stack.length - 1;
      mark("forward", url.pathname, from);

      // Phones, product card -> product page: hero image transition. Stops
      // the click here (capture phase) so the Link's own view transition
      // never starts, and navigates itself.
      const cover = a.matches("[data-product-card]")
        ? a.querySelector("[data-product-card-cover]")
        : null;
      if (cover && url.pathname.startsWith("/products/") && matchMedia("(max-width: 768px)").matches) {
        e.preventDefault();
        e.stopPropagation();
        runHeroTransition(cover, key, (href) => router.push(href));
      }
    };

    // Browser back / forward.
    const onPop = () => {
      const key = location.pathname + location.search;
      const from = pathOf(stack[index]);
      if (stack[index - 1] === key) {
        index -= 1;
        mark("back", location.pathname, from);
      } else if (stack[index + 1] === key) {
        index += 1;
        mark("forward", location.pathname, from);
      } else {
        mark("back", location.pathname, from);
      }
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop);
    };
  }, [router]);

  return null;
}
