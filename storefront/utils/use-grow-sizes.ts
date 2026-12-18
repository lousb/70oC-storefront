"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Keeps an image sharp when its frame grows (18 Dec).
 *
 * The browser picks a file from srcset once, from the `sizes` hint and the
 * window size at load. Two cases then came out soft:
 *  - the window is made bigger afterwards: most browsers (Safari above
 *    all) keep the small file;
 *  - object-fit: cover crops the image, so it is drawn wider than its
 *    frame (a landscape photo in a portrait frame), and a `sizes` hint
 *    based on the frame's width asks for too few pixels.
 *
 * This measures the width the image is actually drawn at (frame width,
 * or frame height x the photo's aspect ratio when cover is wider) and,
 * whenever that grows past what has been asked for, updates `sizes` to
 * that exact width. Changing `sizes` makes every browser re-pick from
 * srcset and fetch the bigger file. It only ever grows, so nothing
 * re-downloads when the window shrinks.
 */
export function useGrowSizes(initialSizes: string | undefined, cover = true) {
  const [sizes, setSizes] = useState(initialSizes);
  const elRef = useRef<HTMLImageElement | null>(null);
  const askedRef = useRef(0);

  const measure = useCallback(() => {
    const img = elRef.current;
    if (!img) return;
    const rect = img.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    let drawn = rect.width;
    if (cover && img.naturalWidth && img.naturalHeight) {
      drawn = Math.max(rect.width, rect.height * (img.naturalWidth / img.naturalHeight));
    }
    drawn = Math.ceil(drawn);
    if (!askedRef.current) {
      // First look: the initial `sizes` already covers the frame's width.
      askedRef.current = Math.ceil(rect.width);
    }
    // 5% leeway so sub-pixel layout changes don't trigger fetches.
    if (drawn > askedRef.current * 1.05) {
      askedRef.current = drawn;
      setSizes(`${drawn}px`);
    }
  }, [cover]);

  useEffect(() => {
    const img = elRef.current;
    if (!img || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(img);
    return () => ro.disconnect();
  }, [measure]);

  const ref = useCallback(
    (img: HTMLImageElement | null) => {
      elRef.current = img;
      if (img?.complete && img.naturalWidth) measure();
    },
    [measure],
  );

  return { sizes, ref, measure };
}
