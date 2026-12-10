"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Home only: marks every floating element tagged data-adapt (the 7 / 0 / OC
// glyphs and each header item: byline, nav links, Cart, clock,
// temperature, mobile triggers) with data-on-white while its centre sits
// over an anchor section's white second slide (data-white-slide, while
// that slide is the active one), so each turns black on its own
// (floating-logo / header-content CSS). Checked every frame while on Home:
// a handful of rects, cheap, and it keeps up with scrolling, slide changes
// and resizes. Renders nothing.
export function OnWhiteDetector() {
  const pathname = usePathname();

  useEffect(() => {
    const items = () => Array.from(document.querySelectorAll<HTMLElement>("[data-adapt]"));
    if (pathname !== "/") {
      for (const el of items()) el.removeAttribute("data-on-white");
      return;
    }
    let raf = 0;
    const tick = () => {
      const slides = Array.from(
        document.querySelectorAll<HTMLElement>('[data-white-slide][data-active="true"]'),
      ).map((el) => el.getBoundingClientRect());
      for (const el of items()) {
        const r = el.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        const onWhite = slides.some((b) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom);
        if ((el.dataset.onWhite === "true") !== onWhite) el.dataset.onWhite = String(onWhite);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pathname]);

  return null;
}
