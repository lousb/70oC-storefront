"use client";

import { useEffect, useRef } from "react";
import s from "./splash-trail.module.css";

// Cursor image trail for the Enter Site splash: as the pointer moves, an
// image from Site Settings > Entrance Splash Gallery drops in at the cursor
// every `spacing` px, then fades away. Images are added straight to the DOM
// (no React state per image), so it stays smooth however fast you move.

export type SplashImage = { url: string; width: number; height: number };

export type TrailConfig = {
  /** px the cursor travels between images */
  spacing: number;
  /** image width in px (height follows its own ratio) */
  width: number;
  /** ms an image stays fully visible */
  lifeMs: number;
  /** ms it takes to fade away */
  fadeMs: number;
  /** ms it takes to appear */
  inMs: number;
  /** most images on screen at once (oldest go first) */
  maxImages: number;
  /** size an image starts at as it appears (1 = full size) */
  startScale: number;
  /** random tilt either way, in degrees (0 = straight) */
  rotation: number;
  /** pick images at random instead of in gallery order */
  random: boolean;
};

export const DEFAULT_TRAIL: TrailConfig = {
  spacing: 90,
  width: 240,
  lifeMs: 700,
  fadeMs: 450,
  inMs: 250,
  maxImages: 10,
  startScale: 0.85,
  rotation: 0,
  random: false,
};

// Sized for the trail at 2x (retina), WebP at 95: crisp, light.
function sized(url: string, width: number) {
  if (!url.startsWith("https://cdn.sanity.io/") || /\.svg(\?|$)/i.test(url)) return url;
  const u = new URL(url);
  u.searchParams.set("w", String(Math.round(width * 2)));
  u.searchParams.set("fm", "webp");
  u.searchParams.set("q", "95");
  u.searchParams.set("fit", "max");
  return u.toString();
}

export function SplashTrail({
  images,
  config,
  active,
}: {
  images: SplashImage[];
  config: TrailConfig;
  active: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const configRef = useRef(config);
  configRef.current = config;

  // Preload so images appear the instant they're needed.
  useEffect(() => {
    for (const img of images) {
      const pre = new Image();
      pre.src = sized(img.url, config.width);
    }
  }, [images, config.width]);

  useEffect(() => {
    const root = ref.current;
    if (!active || !root || images.length === 0) return;
    let last: { x: number; y: number } | null = null;
    let index = 0;
    const timers = new Set<number>();

    const spawn = (x: number, y: number) => {
      const cfg = configRef.current;
      const pick = cfg.random ? Math.floor(Math.random() * images.length) : index++ % images.length;
      const image = images[pick];
      const el = document.createElement("img");
      el.src = sized(image.url, cfg.width);
      el.alt = "";
      el.className = s.item;
      el.style.width = `${cfg.width}px`;
      el.style.aspectRatio = `${image.width} / ${image.height}`;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.style.setProperty("--rot", `${(Math.random() * 2 - 1) * cfg.rotation}deg`);
      el.style.setProperty("--start", String(cfg.startScale));
      el.style.setProperty("--in", `${cfg.inMs}ms`);
      el.style.setProperty("--life", `${cfg.lifeMs}ms`);
      el.style.setProperty("--fade", `${cfg.fadeMs}ms`);
      root.appendChild(el);
      while (root.childElementCount > Math.max(1, cfg.maxImages)) root.firstElementChild?.remove();
      const t = window.setTimeout(() => {
        el.remove();
        timers.delete(t);
      }, cfg.inMs + cfg.lifeMs + cfg.fadeMs + 50);
      timers.add(t);
    };

    const onMove = (e: PointerEvent) => {
      const { clientX: x, clientY: y } = e;
      if (!last) {
        last = { x, y };
        spawn(x, y);
        return;
      }
      if (Math.hypot(x - last.x, y - last.y) >= configRef.current.spacing) {
        last = { x, y };
        spawn(x, y);
      }
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      for (const t of timers) clearTimeout(t);
      root.replaceChildren();
    };
  }, [active, images]);

  return <div ref={ref} className={s.trail} aria-hidden="true" />;
}
