"use client";

import { useEffect, useState } from "react";

// Test option for the home page anchor sections:
//
//   /?scroll-pin   each section's title + 3 thumbnails pin to the centre
//                  of the screen while the section scrolls, held 20px
//                  inside its top/bottom edges
//   /              off (the default)
//
// Only on while ?scroll-pin is in the address; nothing is remembered.
const OFF_VALUES = ["off", "0", "false", "no"];
// Earlier versions remembered it per tab; clear that so it can't stick.
const OLD_SESSION_KEY = "70oc-scroll-pin-on";

export function useScrollPin() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    try {
      sessionStorage.removeItem(OLD_SESSION_KEY);
    } catch {
      /* ignore */
    }
    const params = new URLSearchParams(window.location.search);
    setOn(
      params.has("scroll-pin") &&
        !OFF_VALUES.includes((params.get("scroll-pin") ?? "").toLowerCase()),
    );
  }, []);

  return on;
}
