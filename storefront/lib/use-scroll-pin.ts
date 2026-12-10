"use client";

import { useEffect, useState } from "react";

// Home page anchor sections: each section's title + 3 thumbnails pin to
// the centre of the screen while the section scrolls, held 20px inside its
// top/bottom edges. On by default; /?scroll-pin=off shows the old static
// layout for comparison (nothing is remembered).
const OFF_VALUES = ["off", "0", "false", "no"];
// Earlier versions remembered it per tab; clear that so it can't stick.
const OLD_SESSION_KEY = "70oc-scroll-pin-on";

export function useScrollPin() {
  // Starts on so the server-rendered page already has the pinned layout.
  const [on, setOn] = useState(true);

  useEffect(() => {
    try {
      sessionStorage.removeItem(OLD_SESSION_KEY);
    } catch {
      /* ignore */
    }
    const params = new URLSearchParams(window.location.search);
    setOn(!OFF_VALUES.includes((params.get("scroll-pin") ?? "").toLowerCase()));
  }, []);

  return on;
}
