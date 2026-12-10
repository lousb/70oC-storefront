"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { getLenis } from "./lenis-store";
import s from "./story-article.module.css";

// Desktop thumbnail strip on a story page. Every white stretch between the
// story's images gets its own copy of the strip, in a track that covers
// that stretch (20px clear of the images either side). Inside its track
// the strip is position: sticky at the screen's vertical centre, so it's
// truly scroll-pinned (native, no per-frame positioning) and can never
// reach an image. Only the strip whose stretch is under the middle of the
// screen is visible; the others fade out. Each thumb smooth-scrolls to its
// image.

const CLEARANCE = 20; // px kept between a strip and any image
const THUMB_W = 60;
const THUMB_GAP = 2;
const THUMB_H = 80;

type Track = { top: number; height: number };

export function StoryThumbs({
  items,
}: {
  items: { id: string; node: ReactNode }[];
}) {
  const layerRef = useRef<HTMLDivElement>(null);
  const trackRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [current, setCurrent] = useState(-1);

  // Work out the white stretches (in the article's own coordinates).
  // Re-run whenever the article changes size (images loading, resizes).
  useLayoutEffect(() => {
    const layer = layerRef.current;
    const article = layer?.parentElement;
    if (!layer || !article) return;
    const stripWidth = items.length * (THUMB_W + THUMB_GAP);

    const measure = () => {
      const a = article.getBoundingClientRect();
      const left = layer.getBoundingClientRect().left;
      const media = Array.from(
        // Story figures only: the hero belongs to the first stretch, so the
        // first strip starts pinned at the centre of the first screen
        // (where the design puts it, beside the hero).
        article.querySelectorAll<HTMLElement>("[id^='fig-']"),
      )
        .map((el) => el.getBoundingClientRect())
        .filter((m) => m.height > 0 && m.right > left && m.left < left + stripWidth)
        .map((m) => ({ top: m.top - a.top, bottom: m.bottom - a.top }))
        .sort((x, y) => x.top - y.top);

      const next: Track[] = [];
      let start = 0;
      for (const m of media) {
        if (m.top > start) next.push({ top: start, height: m.top - start });
        start = Math.max(start, m.bottom);
      }
      next.push({ top: start, height: a.height - start });

      const fitted = next
        .map((t, i) => ({
          top: t.top + (i === 0 ? 0 : CLEARANCE),
          height: t.height - (i === 0 ? CLEARANCE : CLEARANCE * 2),
        }))
        .filter((t) => t.height >= THUMB_H);

      setTracks((prev) =>
        prev.length === fitted.length &&
        prev.every((p, i) => Math.abs(p.top - fitted[i].top) < 1 && Math.abs(p.height - fitted[i].height) < 1)
          ? prev
          : fitted,
      );
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(article);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [items.length]);

  // Which stretch is under the middle of the screen.
  useEffect(() => {
    const els = trackRefs.current.slice(0, tracks.length).filter((el): el is HTMLDivElement => !!el);
    if (!els.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const i = Number((entry.target as HTMLElement).dataset.index);
          if (entry.isIntersecting) setCurrent(i);
          else setCurrent((cur) => (cur === i ? -1 : cur));
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [tracks]);

  const goTo = (id: string) => (e: React.MouseEvent) => {
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    const lenis = getLenis();
    // Centre the image on screen (the top of the page for the hero).
    const rect = target.getBoundingClientRect();
    const offset =
      id === "story-top" ? 0 : -(window.innerHeight - Math.min(rect.height, window.innerHeight)) / 2;
    if (lenis) lenis.scrollTo(target, { offset, duration: 1.2 });
    else target.scrollIntoView({ behavior: "smooth", block: id === "story-top" ? "start" : "center" });
    history.replaceState(history.state, "", `#${id}`);
  };

  return (
    <div ref={layerRef} className={s.thumbLayer} aria-hidden={false}>
      {tracks.map((t, i) => (
        <div
          key={i}
          ref={(el) => {
            trackRefs.current[i] = el;
          }}
          data-index={i}
          className={s.thumbTrack}
          style={{ top: t.top, height: t.height }}
        >
          <nav
            className={s.thumbs}
            aria-label={i === 0 ? "Story images" : undefined}
            aria-hidden={i === current ? undefined : true}
            data-current={i === current}
          >
            {items.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={s.thumb}
                onClick={goTo(item.id)}
                tabIndex={i === current ? undefined : -1}
              >
                {item.node}
              </a>
            ))}
          </nav>
        </div>
      ))}
    </div>
  );
}
