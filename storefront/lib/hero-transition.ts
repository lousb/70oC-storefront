// Phones: product card -> product page hero transition.
//
// The tapped card's image lifts off the grid and glides straight into the
// spot it will have at the top of the product page (full width, 4:5, see
// .galleryItem in app/products/[slug]/page.module.css) while everything
// else fades to white. It doesn't wait for the next page: the move starts
// on tap. Once the product page has loaded and its first image is ready
// underneath, the white fades away revealing the page around the image,
// the cart bar rises in from below (html[data-hero-reveal], globals.css),
// and the stand-in image is removed (it's sitting exactly on the real one).
//
// Runs instead of the normal view-transition crossfade for these taps
// (components/nav-direction.tsx).

const EASE_MOVE = "cubic-bezier(0.65, 0, 0.35, 1)";
const EASE_FADE = "cubic-bezier(0.45, 0, 0.55, 1)";
const WHITE_IN_MS = 350;
const MOVE_MS = 900;
const MOVE_DELAY_MS = 100;
const REVEAL_MS = 700;
const MAX_WAIT_MS = 6000; // give up waiting for the page and reveal anyway
const DEST_RATIO = 5 / 4; // height / width of the product page's first image

let running = false;

export function runHeroTransition(
  cover: Element,
  href: string,
  navigate: (href: string) => void,
) {
  if (running) {
    navigate(href);
    return;
  }
  running = true;
  const root = document.documentElement;
  const rect = cover.getBoundingClientRect();
  const img =
    (cover.querySelector("img.fade-image") as HTMLImageElement | null) ??
    (cover.querySelector("img") as HTMLImageElement | null);
  const targetPath = new URL(href, location.href).pathname;

  // White wash over the page.
  const wash = document.createElement("div");
  wash.style.cssText =
    "position:fixed;inset:0;z-index:20000;background:#fff;opacity:0;pointer-events:none";
  // The flying image, starting exactly where the card image is.
  const flyer = document.createElement("div");
  flyer.style.cssText = `position:fixed;z-index:20001;overflow:hidden;pointer-events:none;top:${rect.top}px;left:${rect.left}px;width:${rect.width}px;height:${rect.height}px;background:#f1f1f1`;
  if (img) {
    const clone = document.createElement("img");
    clone.src = img.currentSrc || img.src;
    clone.alt = "";
    clone.style.cssText = "display:block;width:100%;height:100%;object-fit:cover";
    flyer.appendChild(clone);
  }
  document.body.append(wash, flyer);

  const vw = window.innerWidth;
  wash.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: WHITE_IN_MS,
    easing: EASE_FADE,
    fill: "forwards",
  });
  const move = flyer.animate(
    [
      { top: `${rect.top}px`, left: `${rect.left}px`, width: `${rect.width}px`, height: `${rect.height}px` },
      { top: "0px", left: "0px", width: `${vw}px`, height: `${vw * DEST_RATIO}px` },
    ],
    { duration: MOVE_MS, delay: MOVE_DELAY_MS, easing: EASE_MOVE, fill: "forwards" },
  );

  navigate(href);

  const start = performance.now();
  let readyAt = 0;
  const pageReady = () =>
    new Promise<void>((resolve) => {
      const check = () => {
        const target = document.querySelector("[data-vt-hero-target] img.fade-image, [data-vt-hero-target] img") as
          | HTMLImageElement
          | null;
        const onPage = location.pathname === targetPath;
        // Loaded, and through FadeImage's own 0.6s fade-in (globals.css),
        // so the real image is fully there under the stand-in.
        const ready =
          onPage && target && target.complete && target.naturalWidth > 0 &&
          (target.dataset.loaded === undefined || target.dataset.loaded === "true");
        if (ready && !readyAt) readyAt = performance.now();
        if ((readyAt && performance.now() - readyAt > 650) || performance.now() - start > MAX_WAIT_MS) {
          resolve();
          return;
        }
        requestAnimationFrame(check);
      };
      check();
    });

  Promise.all([move.finished.catch(() => undefined), pageReady()]).then(() => {
    window.scrollTo(0, 0);
    root.setAttribute("data-hero-reveal", "");
    const out = wash.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: REVEAL_MS,
      easing: EASE_FADE,
      fill: "forwards",
    });
    out.finished.finally(() => {
      wash.remove();
      flyer.remove();
      running = false;
      window.setTimeout(() => root.removeAttribute("data-hero-reveal"), 1200);
    });
  });
}
