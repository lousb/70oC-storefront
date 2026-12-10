"use client";

import { forwardRef, useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import s from "./page.module.css";

gsap.registerPlugin(ScrollTrigger);

// Ambient rotation tied to page scroll (same gsap + ScrollTrigger pattern
// as components/image-block.tsx) — scrubbing the whole document's scroll
// range into a fixed number of full turns. Kept small/subtle on purpose —
// this is a background detail, not the focal point of the page.
//
// Positioning IS handled here now (position: fixed, viewport-relative —
// see .floatingIconBox), but the pin-synced show/hide isn't: this is
// rendered as a sibling of .productDetails, not a child of it (see
// product-section.tsx) — a position:fixed ancestor (which .productDetails
// becomes for the pin's duration) always opens its own stacking context,
// which would trap this box's mix-blend-mode: difference so it could only
// ever blend against .productDetails' own contents instead of the actual
// gallery photo next to it. product-section.tsx forwards a ref here (this
// wraps the outer box in forwardRef for that) and toggles a class on it
// from the same ScrollTrigger that pins the panel, so it still only shows
// centered on screen for exactly the same window .productDetails is
// pinned for.
const TURNS_PER_PAGE = 0.35;

// One icon fills the box as before. Two or three stack top to bottom in
// the same box, each 1/2 or 1/3 its size, spaced evenly and centred, each
// turning on its own centre.
export const FloatingCategoryIcon = forwardRef<HTMLDivElement, { srcs: string[] }>(
  function FloatingCategoryIcon({ srcs }, ref) {
    const iconRefs = useRef<(HTMLImageElement | null)[]>([]);
    const icons = srcs.slice(0, 3);

    useEffect(() => {
      const els = iconRefs.current.filter((el): el is HTMLImageElement => !!el);
      if (els.length === 0) return;

      const tween = gsap.to(els, {
        rotation: TURNS_PER_PAGE * 360,
        ease: "none",
        scrollTrigger: {
          trigger: document.body,
          start: "top top",
          end: "bottom bottom",
          // A little lag (instead of scrub: true / 1-to-1) so the rotation
          // eases behind the scroll rather than snapping to it — reads
          // slower and softer.
          scrub: 1.5,
        },
      });

      return () => {
        tween.scrollTrigger?.kill();
        tween.kill();
      };
    }, [icons.length]);

    return (
      <div
        ref={ref}
        className={s.floatingIconTrack}
        data-count={icons.length}
        style={{ ["--icon-count" as string]: icons.length }}
        aria-hidden="true"
      >
        <div className={s.floatingIconBox}>
          {/* Every icon uses the same absolutely positioned .floatingIcon
              img as the single-icon case (the stacked flex version showed a
              washed-out box over the lower icon on the white panel). With
              2 or 3 icons each gets a 1/n slice of the box height, 10% gap
              between them, full width with object-fit: contain so it stays
              centred, and turns on its own centre. */}
          {icons.map((src, i) => {
            const n = icons.length;
            const style =
              n === 1
                ? undefined
                : {
                    top: `calc(${i} * ((100% - ${10 * (n - 1)}%) / ${n} + 10%))`,
                    height: `calc((100% - ${10 * (n - 1)}%) / ${n})`,
                    bottom: "auto",
                  };
            return (
              <img
                key={i}
                ref={(el) => {
                  iconRefs.current[i] = el;
                }}
                src={src}
                alt=""
                className={s.floatingIcon}
                style={style}
              />
            );
          })}
        </div>
      </div>
    );
  },
);
