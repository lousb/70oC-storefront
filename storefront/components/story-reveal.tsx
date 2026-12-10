"use client";

import { useEffect } from "react";

// Story page: anything marked data-reveal (the footnote pull-outs) rises
// and fades in once it scrolls into view, same motion as the rest of the
// site (opacity 0 -> 1, 20px up, 0.6s). Styles: [data-reveal] in
// story-article.module.css. Renders nothing.
export function StoryReveal() {
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>("[data-reveal]");
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.revealed = "true";
          io.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}
