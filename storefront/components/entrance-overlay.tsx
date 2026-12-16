"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import s from "./entrance-overlay.module.css";
import { splitTextLines } from "../utils/text-lines";
// import { FloatingLogo } from "./floating-logo"; // splash logo hidden, see below
import { DEFAULT_TRAIL, SplashTrail, type SplashImage, type TrailConfig } from "./splash-trail";
import { SplashTrailControls, parseTrail } from "./splash-trail-controls";

// Marks the site as entered (html[data-entered] + a "70oc:entered" event):
// the fog overlay waits for this before its idle timer starts.
function markEntered() {
  document.documentElement.setAttribute("data-entered", "");
  window.dispatchEvent(new Event("70oc:entered"));
}

// Cursor trail settings: saved in this browser when tuned with ?trail.
// Bump the version when DEFAULT_TRAIL changes, so old saved settings
// don't override the new defaults.
const TRAIL_STORAGE_KEY = "70oc-splash-trail-v3";

// ============================================================
// SPLASH SETTINGS: tweak the Enter Site splash here.
// The sentence and button label are edited in Studio
// (Site Settings > Entrance Splash Text / Label); the values below are
// only used when those are empty. Cursor trail images are in Site
// Settings > Entrance Splash Gallery, and the trail's own settings in the
// panel at /?trail.
// ============================================================
export const SPLASH = {
  /** Off for now per final feedback (16 Dec): visitors land straight on
   *  the homepage. Set back to true to bring the splash back. */
  enabled: false,

  // Copy fallbacks
  text: "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Maecenas tristique posuere velit, et feugiat lacus tempor non.",
  enterLabel: "Continue",

  // Look
  background: "#fff",
  textColor: "#000",
  /** sentence width on desktop, in grid columns (of 18) */
  textColumnsDesktop: 14,
  /** CSS font size; var(--font-size) is the site's body size (14px desktop, 12px mobile) */
  textSize: "var(--font-size)",

  // Reveal
  // Each typed line fades and un-blurs in as one piece (no word by word).
  /** ms between each line starting to appear (only matters with 2+ lines) */
  lineStaggerMs: 250,
  /** ms each line (and the logo / Continue) takes to appear */
  lineRevealMs: 1100,
  /** px of blur each line starts from */
  blurPx: 10,
  /** ms after the last line before Continue appears */
  enterDelayMs: 200,

  // Exit (after clicking Enter Site)
  /** ms for the text to fade out */
  textFadeMs: 390,
  /** ms for the black background to fade out, after the text */
  backgroundFadeMs: 780,
};
// ============================================================

// Mounted once in the root layout, so it plays on a real page load (first
// visit or refresh) but not on in-app navigation. Plays the word-by-word
// reveal, then Enter Site fades in; it stays up until clicked.

export function EntranceOverlay({
  images = [],
  text,
  enterLabel,
}: {
  images?: SplashImage[];
  /** Site Settings > Entrance Splash Text */
  text?: string | null;
  /** Site Settings > Entrance Splash Label */
  enterLabel?: string | null;
}) {
  // Lines of words (utils/text-lines.tsx), so line breaks in the text are kept.
  const { lines } = useMemo(
    () => splitTextLines(text?.trim() || SPLASH.text),
    [text],
  );
  const revealTotalMs = Math.max(0, lines.length - 1) * SPLASH.lineStaggerMs + SPLASH.lineRevealMs;
  const pathname = usePathname();
  const [trail, setTrail] = useState<TrailConfig>(DEFAULT_TRAIL);
  const [showTrailControls, setShowTrailControls] = useState(false);
  const trailLoaded = useRef(false);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(TRAIL_STORAGE_KEY);
      if (saved) setTrail(parseTrail(JSON.parse(saved), DEFAULT_TRAIL));
    } catch {
      /* ignore */
    }
    trailLoaded.current = true;
    setShowTrailControls(new URLSearchParams(window.location.search).has("trail"));
  }, []);
  useEffect(() => {
    if (!trailLoaded.current) return;
    try {
      localStorage.setItem(TRAIL_STORAGE_KEY, JSON.stringify(trail));
    } catch {
      /* ignore */
    }
  }, [trail]);
  const [visible, setVisible] = useState(SPLASH.enabled);
  const [revealed, setRevealed] = useState(false);
  const [hiding, setHiding] = useState(false);
  const rafRef = useRef(0);
  const rafRef2 = useRef(0);

  const isStudio = pathname.startsWith("/studio");

  useEffect(() => {
    // Splash switched off (SPLASH.enabled): mark the site as entered
    // straight away so the logo, header and fog behave as after Continue.
    if (isStudio || !SPLASH.enabled) {
      markEntered();
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (prefersReducedMotion) {
      setVisible(false);
      markEntered();
      return;
    }

    // Two rafs so the initial (opacity 0, translateY 20px) state actually
    // paints before flipping to the revealed one — otherwise the browser
    // can coalesce both into a single frame and the transition never
    // plays.
    rafRef.current = requestAnimationFrame(() => {
      rafRef2.current = requestAnimationFrame(() => {
        setRevealed(true);
      });
    });

    return () => {
      cancelAnimationFrame(rafRef.current);
      cancelAnimationFrame(rafRef2.current);
    };
    // Intentionally empty deps — this should only ever run once, on
    // first mount of the root layout (see comment above), never again
    // for the lifetime of this client-side session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fade out, then unmount once the fade has finished.
  useEffect(() => {
    if (!hiding) return;
    const removeTimer = setTimeout(
      () => setVisible(false),
      SPLASH.textFadeMs + SPLASH.backgroundFadeMs,
    );
    return () => clearTimeout(removeTimer);
  }, [hiding]);

  if (isStudio || !visible) return null;

  return (
    <div
      className={s.overlay}
      data-hiding={hiding}
      style={
        {
          "--splash-bg": SPLASH.background,
          "--splash-color": SPLASH.textColor,
          "--splash-columns": SPLASH.textColumnsDesktop,
          "--splash-text-size": SPLASH.textSize,
          "--splash-reveal": `${SPLASH.lineRevealMs}ms`,
          "--splash-blur": `${SPLASH.blurPx}px`,
          "--splash-text-fade": `${SPLASH.textFadeMs}ms`,
          "--splash-bg-fade": `${SPLASH.backgroundFadeMs}ms`,
        } as React.CSSProperties
      }
    >
      {/* Images trailing the cursor (Site Settings > Entrance Splash
          Gallery), under the text, Enter Site and logo. Stops once Enter
          Site is clicked. */}
      <SplashTrail images={images} config={trail} active={!hiding} />
      {showTrailControls && !hiding && (
        <SplashTrailControls config={trail} setConfig={setTrail} imageCount={images.length} />
      )}
      {/* The 70oC mark fades in once the last line has landed, in exactly
          its homepage position, so it hands straight over to the real
          logo underneath as the splash fades away. */}
      {/* Hidden (Dec 2026): no 70oC on the splash. The real logo fades
          in once Continue is clicked (floating-logo.module.css). */}
      {/* <div
        className={s.logo}
        data-revealed={revealed}
        style={{ transitionDelay: `${revealTotalMs}ms` }}
      >
        <FloatingLogo decorative />
      </div> */}
      {/* Only the sentence is centered; the button hangs below it
          (absolutely positioned) so it doesn't shift the sentence up. */}
      <div className={s.content} data-hiding={hiding}>
      <p className={s.text} data-revealed={revealed} aria-hidden="true">
        {lines.map((line, i) => (
          <Fragment key={i}>
            {i > 0 ? "\n" : null}
            <span className={s.line} style={{ transitionDelay: `${i * SPLASH.lineStaggerMs}ms` }}>
              {line.map((w) => w.text).join(" ")}
            </span>
          </Fragment>
        ))}
      </p>
      <button
        type="button"
        className={s.enter}
        data-revealed={revealed}
        style={{ transitionDelay: `${revealTotalMs + SPLASH.enterDelayMs}ms` }}
        onClick={() => {
          setHiding(true);
          markEntered();
          // Cues the home sections' entrance (thumbnails 1, 2, 3, then
          // the title, see anchor-carousel-section.module.css). Cleared
          // once it has played so later visits to Home don't replay it.
          const root = document.documentElement;
          root.setAttribute("data-entering", "");
          window.setTimeout(() => root.removeAttribute("data-entering"), 2500);
        }}
        disabled={hiding}
      >
        {enterLabel?.trim() || SPLASH.enterLabel}
      </button>
      </div>
    </div>
  );
}
