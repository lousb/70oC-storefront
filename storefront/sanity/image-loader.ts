"use client";

import type { ImageLoaderProps } from "next/image";

/**
 * Global next/image loader (next.config.ts `loaderFile`). Resizing and
 * compression happen on the image CDNs themselves, so nothing goes through
 * Vercel's optimiser:
 * - Sanity: width per srcset step (so each screen/DPR gets the size it
 *   actually displays), quality 90, auto=format (WebP/AVIF).
 *   If the URL already sets both w and h (a fixed crop), h is scaled to
 *   keep the same ratio.
 * - Shopify: its `width` param (Shopify serves WebP automatically).
 * - SVGs and anything else (local /public files, data URLs) pass through.
 */
export default function imageLoader({ src, width, quality }: ImageLoaderProps) {
  // 90: visually lossless, still far lighter than the original upload.
  const q = quality ?? 90;

  if (src.startsWith("https://cdn.sanity.io/") && !/\.svg(\?|$)/i.test(src)) {
    const url = new URL(src);
    const w = Number(url.searchParams.get("w"));
    const h = Number(url.searchParams.get("h"));
    if (w && h) url.searchParams.set("h", String(Math.round((h * width) / w)));
    url.searchParams.set("w", String(width));
    url.searchParams.set("q", String(q));
    url.searchParams.set("auto", "format");
    if (!url.searchParams.has("fit")) url.searchParams.set("fit", "max");
    return url.toString();
  }

  if (src.startsWith("https://cdn.shopify.com/")) {
    const url = new URL(src);
    url.searchParams.set("width", String(width));
    return url.toString();
  }

  return src;
}
