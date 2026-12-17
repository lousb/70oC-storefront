"use client";

// Newsletter sign-up pop-up (Set-Up-Components/popup/Pop-Up.pdf), 17 Dec.
// A white panel down the left edge of the screen (full screen on mobile):
// image, Close, the message, then Email / Submit. Shows once per visitor
// (remembered in this browser), DELAY_MS after they've entered the site
// (html[data-entered], set by entrance-overlay.tsx - straight away while
// the splash is switched off). Sign-ups go through the same Omnisend
// action as the footer newsletter. Image, text and on/off live in
// Site Settings > Newsletter Pop-up.

import Image from "next/image";
import { usePathname } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { newsletterAction } from "../app/actions";
import s from "./newsletter-popup.module.css";

// ============================================================
// POP-UP SETTINGS: tweak here.
/** ms after entering the site before the pop-up slides in */
const DELAY_MS = 10000;
/** Remembers that this browser has seen the pop-up. Bump the version to
 *  show it to everyone again. */
const SEEN_KEY = "70oc-newsletter-popup-seen-v1";
/** ms the slide-out takes (newsletter-popup.module.css), before unmount */
const EXIT_MS = 650;
/** Used until an image is set in Site Settings (the photo from the design,
 *  750 x 1000 so it's sharp at 2x). */
const FALLBACK_IMAGE = "/images/newsletter-popup.jpg";
const FALLBACK_TEXT =
  "Sign up to occasionally receive new thoughts and product launches.";
// ============================================================

export function NewsletterPopup({
  enabled = true,
  text,
  imageUrl,
  imageAlt,
  imageLqip,
}: {
  enabled?: boolean;
  text?: string | null;
  imageUrl?: string | null;
  imageAlt?: string | null;
  imageLqip?: string | null;
}) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  const [state, dispatch, isPending] = useActionState(newsletterAction, "idle");

  const imageSrc = imageUrl || FALLBACK_IMAGE;
  const excluded = pathname.startsWith("/studio") || pathname.startsWith("/lab");

  // Wait for "entered", then DELAY_MS, then show (first visit only).
  useEffect(() => {
    if (!enabled || excluded) return;
    try {
      if (localStorage.getItem(SEEN_KEY)) return;
    } catch {
      /* storage blocked: still show, just can't remember it */
    }

    let timer = 0;
    const start = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        try {
          localStorage.setItem(SEEN_KEY, "1");
        } catch {
          /* ignore */
        }
        setMounted(true);
      }, DELAY_MS);
    };

    if (document.documentElement.hasAttribute("data-entered")) start();
    else window.addEventListener("70oc:entered", start, { once: true });

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("70oc:entered", start);
    };
    // Runs once per page load; route changes don't restart the timer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  // Flip data-state a frame after mount so the slide-in transition runs.
  useEffect(() => {
    if (!mounted) return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setShown(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [mounted]);

  const close = () => {
    setShown(false);
    window.setTimeout(() => setMounted(false), EXIT_MS);
  };

  useEffect(() => {
    if (!shown) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shown]);

  if (!mounted || excluded) return null;

  return (
    <aside
      className={s.popup}
      data-state={shown ? "open" : "closed"}
      // Lets the floating logo go solid black over it (floating-logo.module.css).
      data-newsletter-popup
      role="dialog"
      aria-label="Newsletter sign up"
      data-lenis-prevent
    >
      {imageSrc && (
        <div className={s.media}>
          <Image
            src={imageSrc}
            alt={imageAlt ?? ""}
            fill
            sizes="(max-width: 768px) 100vw, 325px"
            style={{ objectFit: "cover" }}
            placeholder={imageUrl && imageLqip ? "blur" : "empty"}
            blurDataURL={imageUrl ? imageLqip ?? undefined : undefined}
          />
        </div>
      )}

      <button type="button" className={s.close} onClick={close}>
        Close
      </button>

      <p className={s.text}>
        {state === "success"
          ? "You\u2019re in, we\u2019ll keep you updated."
          : text?.trim() || FALLBACK_TEXT}
      </p>

      {state !== "success" && (
        <form className={s.form} action={dispatch}>
          <input
            className={s.input}
            name="email"
            type="email"
            required
            placeholder="Email"
            aria-label="Email"
            autoComplete="email"
          />
          <button className={s.submit} type="submit" disabled={isPending}>
            {isPending ? "Sending" : "Submit"}
          </button>
          {state === "error" && (
            <p className={s.error}>Something went wrong, please try again.</p>
          )}
        </form>
      )}
    </aside>
  );
}
