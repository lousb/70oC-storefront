"use client";

import { useEffect } from "react";

// Story page, desktop: footnote pull-outs sit level with the line that
// references them. When two references are close (a long note, then
// another reference a line later) the notes overlapped. This pushes each
// note down just enough to clear the one above it (GAP px), in reading
// order, and redoes it on resize and once fonts have loaded. Mobile lists
// the notes under each answer instead, so it does nothing there.
// Renders nothing. Notes are [data-sidenote] in story-question-block.tsx.
const GAP = 12;

export function StorySidenoteStack() {
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 769px)");
    let raf = 0;

    const layout = () => {
      const notes = Array.from(document.querySelectorAll<HTMLElement>("[data-sidenote]"));
      notes.forEach((n) => (n.style.marginTop = ""));
      if (!mq.matches) return;
      let prevBottom = -Infinity;
      for (const note of notes) {
        const rect = note.getBoundingClientRect();
        if (!rect.height) continue;
        const top = rect.top + window.scrollY;
        const shift = prevBottom + GAP - top;
        if (shift > 0) note.style.marginTop = `${Math.ceil(shift)}px`;
        prevBottom = top + Math.max(shift, 0) + rect.height;
      }
    };

    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(layout);
    };

    schedule();
    document.fonts?.ready.then(schedule);
    window.addEventListener("resize", schedule);
    window.addEventListener("load", schedule);
    mq.addEventListener("change", schedule);
    // Anything that changes the page's height (images finishing loading,
    // text reflowing) re-checks the notes.
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    ro?.observe(document.body);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("load", schedule);
      window.removeEventListener("resize", schedule);
      mq.removeEventListener("change", schedule);
    };
  }, []);
  return null;
}
