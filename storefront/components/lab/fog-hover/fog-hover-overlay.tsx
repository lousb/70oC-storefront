"use client";

// The sauna fog ("screensaver") over the real site. Since 16 Dec it only
// runs on individual sauna hair mask product pages: the product page marks
// itself with [data-fog-page] (app/products/[slug]/page.tsx).
// Previously: on for every visitor on every page (not /studio or /lab).
//
//   any-page?fog-hover       also shows the controls panel
//   any-page?fog-hover=off   turns the fog off (this tab only), and
//                            "Off" in the panel does the same
//
// It sits over the page content but under the header, logo and cart.
// The fog code (and three.js) loads after the page, so it doesn't hold up
// the first paint.

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

// If the fog code fails to download, the page carries on without it.
type FogHoverSiteProps = { onClose: () => void; showControls?: boolean };
const FogHoverSite = dynamic<FogHoverSiteProps>(
  () => import("./fog-hover-site").catch(() => ({ default: () => null })),
  { ssr: false },
);

const OFF_KEY = "70oc-fog-hover-off";
const OLD_ON_KEY = "70oc-fog-hover-on";
const OFF_VALUES = ["off", "0", "false", "no"];

export function FogHoverOverlay() {
  const pathname = usePathname();
  const [active, setActive] = useState(false);
  const [showControls, setShowControls] = useState(false);
  // Waits for "Enter Site" (entrance-overlay.tsx), so the idle timer only
  // starts once the visitor is actually on the site, not on the splash.
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    if (document.documentElement.hasAttribute("data-entered")) {
      setEntered(true);
      return;
    }
    const onEnter = () => setEntered(true);
    window.addEventListener("70oc:entered", onEnter);
    return () => window.removeEventListener("70oc:entered", onEnter);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    let off = false;
    try {
      sessionStorage.removeItem(OLD_ON_KEY);
      off = sessionStorage.getItem(OFF_KEY) === "1";
    } catch {
      /* ignore */
    }
    let controls = false;
    if (params.has("fog-hover")) {
      const value = (params.get("fog-hover") ?? "").toLowerCase();
      off = OFF_VALUES.includes(value);
      controls = !off;
      try {
        if (off) sessionStorage.setItem(OFF_KEY, "1");
        else sessionStorage.removeItem(OFF_KEY);
      } catch {
        /* ignore */
      }
    }
    // const excluded = pathname.startsWith("/studio") || pathname.startsWith("/lab");
    // setActive(!off && !excluded);
    setShowControls(controls);
    if (off || !pathname.startsWith("/products/")) {
      setActive(false);
      return;
    }
    // The new page may still be swapping in, so check again shortly if
    // the marker isn't there yet.
    const check = () => !!document.querySelector("[data-fog-page]");
    setActive(check());
    const t = window.setTimeout(() => setActive(check()), 600);
    return () => window.clearTimeout(t);
  }, [pathname]);

  const turnOff = () => {
    try {
      sessionStorage.setItem(OFF_KEY, "1");
    } catch {
      /* ignore */
    }
    const url = new URL(window.location.href);
    if (url.searchParams.has("fog-hover")) {
      url.searchParams.delete("fog-hover");
      window.history.replaceState(window.history.state, "", url);
    }
    setActive(false);
  };

  return active && entered ? <FogHoverSite onClose={turnOff} showControls={showControls} /> : null;
}
