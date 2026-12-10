"use client";

import { useEffect, useRef } from "react";
import s from "./splash-trail.module.css";

// Cursor image trail for the Enter Site splash: as the pointer moves, an
// image from Site Settings > Entrance Splash Gallery drops in at the cursor
// every `spacing` px, then fades away. Images are added straight to the DOM
// (no React state per image), so it stays smooth however fast you move.

export type SplashImage = { url: string; width: number; height: number };

export type TrailConfig = {
  /** px the cursor travels between images; a new image also needs this
   *  much clear space (x ROOM) from every image still on screen, so they
   *  stay spread out and placed rather than piling up */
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
  spacing: 260,
  width: 280,
  lifeMs: 400,
  fadeMs: 700,
  inMs: 500,
  maxImages: 4,
  startScale: 0.97,
  rotation: 0,
  random: false,
};

// Share of `spacing` a new image needs clear of the others. Below 1 lets
// the newest sit just off the one before it, so it still reads as a
// trail while staying placed. 1 = fully spaced, lower = denser trail.
const ROOM = 0.8;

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
    // Phones: images and spacing scale down with the screen (full size
    // from 1024px wide, never under 55%), so a swipe across a phone still
    // lays down a few images rather than one.
    const sizeScale = () => Math.min(1, Math.max(0.55, window.innerWidth / 1024));
    const spacingNow = () => configRef.current.spacing * sizeScale();
    let index = 0;
    const timers = new Set<number>();

    // Images still on screen and not already on their way out.
    const live = () =>
      Array.from(root.children).filter(
        (c): c is HTMLImageElement => c instanceof HTMLImageElement && !c.dataset.leaving,
      );

    // Clear of every image still showing (centre to centre), so each one
    // lands in its own space.
    const hasRoom = (x: number, y: number) => {
      const gap = spacingNow() * ROOM;
      return live().every(
        (el) => Math.hypot(x - Number(el.dataset.x), y - Number(el.dataset.y)) >= gap,
      );
    };

    // Oldest out gracefully (fade, not a hard cut) when over the max.
    const retire = (el: HTMLImageElement) => {
      const cfg = configRef.current;
      el.dataset.leaving = "";
      el.style.transition = `opacity ${cfg.fadeMs}ms ease-in`;
      el.style.animation = "none";
      el.style.opacity = "0";
      const t = window.setTimeout(() => {
        el.remove();
        timers.delete(t);
      }, cfg.fadeMs + 50);
      timers.add(t);
    };

    const spawn = (x: number, y: number) => {
      const cfg = configRef.current;
      const pick = cfg.random ? Math.floor(Math.random() * images.length) : index++ % images.length;
      const image = images[pick];
      const el = document.createElement("img");
      el.src = sized(image.url, cfg.width);
      el.alt = "";
      el.className = s.item;
      el.style.width = `${cfg.width * sizeScale()}px`;
      el.style.aspectRatio = `${image.width} / ${image.height}`;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.dataset.x = String(x);
      el.dataset.y = String(y);
      el.style.setProperty("--rot", `${(Math.random() * 2 - 1) * cfg.rotation}deg`);
      el.style.setProperty("--start", String(cfg.startScale));
      el.style.setProperty("--in", `${cfg.inMs}ms`);
      el.style.setProperty("--life", `${cfg.lifeMs}ms`);
      el.style.setProperty("--fade", `${cfg.fadeMs}ms`);
      root.appendChild(el);
      const showing = live();
      for (let i = 0; i < showing.length - Math.max(1, cfg.maxImages); i++) retire(showing[i]);
      const t = window.setTimeout(() => {
        el.remove();
        timers.delete(t);
      }, cfg.inMs + cfg.lifeMs + cfg.fadeMs + 50);
      timers.add(t);
    };

    // Finger: each new swipe starts fresh, with an image under the
    // finger straight away.
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      if (hasRoom(e.clientX, e.clientY)) {
        last = { x: e.clientX, y: e.clientY };
        spawn(e.clientX, e.clientY);
      } else {
        last = { x: e.clientX, y: e.clientY };
      }
    };

    const onMove = (e: PointerEvent) => {
      const { clientX: x, clientY: y } = e;
      if (!last) {
        last = { x, y };
        spawn(x, y);
        return;
      }
      if (Math.hypot(x - last.x, y - last.y) >= spacingNow() && hasRoom(x, y)) {
        last = { x, y };
        spawn(x, y);
      }
    };

    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      for (const t of timers) clearTimeout(t);
      root.replaceChildren();
    };
  }, [active, images]);

  return <div ref={ref} className={s.trail} aria-hidden="true" />;
}
