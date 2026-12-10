"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useScrollPin } from "../lib/use-scroll-pin";
import NextImage, { getImageProps } from "next/image";
import { urlForImage } from "../sanity/utils";
import { LinkFieldsType } from "../data/sanity/queries";
import SanityLink from "./sanity-link";
import { FadeImage } from "./fade-image";
import s from "./anchor-carousel-section.module.css";

// Placeholder copy shown until an editor fills in the real Sanity
// fields — matches the "just a working demo for now" approach already
// used for the Shop All / Stories All grids (default title/price).
const DEFAULT_INTRO =
  "A closer look at how touch, scent, heat, and time shape this ritual.";
const DEFAULT_DESCRIPTION =
  "The full story: what it's made of, how it's used, and the sensory experience it's built around.";

type SanityImageField =
  | {
      asset?: { _ref?: string | null } | null;
      alt?: string | null;
      lqip?: string | null;
    }
  | null
  | undefined;

export type AnchorCarouselData = {
  sectionName?: string | null;
  image1?: SanityImageField;
  image3?: SanityImageField;
  image1Mobile?: SanityImageField;
  image3Mobile?: SanityImageField;
  sectionIntro?: string | null;
  sectionDescription?: string | null;
  link?: LinkFieldsType | null;
} | null;

// One 100vh section per home anchor (Pressure / Flow / Momentum /
// Repetition / Balance / Bloom). Each has 3 "views" — Image 1 + the
// (locked) section name, the intro (always a flat white background, no
// image — there is no image2 field), Image 3 + the description —
// toggled via the 3 thumbnails, matching Set-Up-Components'
// 3-different-carousel-views references. The middle/intro thumbnail
// always shows this category's icon (public/icons/categories/<slug>.svg)
// on a white tile rather than an image crop. Real Sanity images are used
// for views 1 and 3 once an editor uploads them; until then those two
// fall back to a flat tone block, same placeholder pattern as the Shop
// All / Stories All grids (see lib/demo-tones.ts).
export function AnchorCarouselSection({
  categoryTitle,
  iconSrc,
  data,
  tones,
  isFirst = false,
  isLast = false,
}: {
  categoryTitle: string;
  /** The anchor's icon (built-in 02Icons PNG or the Studio upload). */
  iconSrc: string;
  data: AnchorCarouselData;
  tones: [string, string];
  /** Last anchor section: in ?scroll-pin its row comes to rest centred. */
  isFirst?: boolean;
  isLast?: boolean;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const pin = useScrollPin();
  // ?scroll-pin: this section is "current" while it covers the middle of
  // the screen (where the row pins). Only the current section's title is
  // fully visible, so titles crossfade as one section hands over to the
  // next.
  const sectionRef = useRef<HTMLElement>(null);

  // First section, phones: how much of the 100vh section Safari's bottom
  // bar is covering right now, as --bar-offset, updated every frame the
  // bar moves (visualViewport resize/scroll), so the title and thumbnails
  // track it exactly as you scroll (see .section[data-first] in the CSS).
  useEffect(() => {
    const el = sectionRef.current;
    const vv = window.visualViewport;
    if (!isFirst || !el || !vv) return;
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;top:0;height:100vh;width:0;visibility:hidden;pointer-events:none";
    document.body.appendChild(probe);
    let raf = 0;
    const update = () => {
      raf = 0;
      const offset = Math.max(0, probe.offsetHeight - vv.height);
      el.style.setProperty("--bar-offset", `${offset}px`);
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    vv.addEventListener("resize", queue);
    vv.addEventListener("scroll", queue);
    window.addEventListener("scroll", queue, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      vv.removeEventListener("resize", queue);
      vv.removeEventListener("scroll", queue);
      window.removeEventListener("scroll", queue);
      probe.remove();
    };
  }, [isFirst]);
  const [isCurrent, setIsCurrent] = useState(false);
  useEffect(() => {
    const el = sectionRef.current;
    if (!pin || !el) return;
    const io = new IntersectionObserver(
      ([entry]) => setIsCurrent(entry.isIntersecting),
      { rootMargin: "-50% 0px -50% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [pin]);


  // Display text always uses categoryTitle (Title Case, e.g. "Pressure")
  // rather than the raw data.sectionName Sanity stores — that field is an
  // upper-case locked code ("PRESSURE") used for matching in app/page.tsx,
  // not meant to be shown as-is (see the Studio-side preview.prepare() in
  // studio/src/schema-types/objects/home/home-section.ts, which does the
  // same reformatting for Sanity's own UI).
  const sectionName = categoryTitle;
  const introText = data?.sectionIntro?.trim() || DEFAULT_INTRO;
  const descriptionText = data?.sectionDescription?.trim() || DEFAULT_DESCRIPTION;
  const link = data?.link;
  // Index 1 (the intro view) is always a flat white background/thumbnail —
  // there's no image field for it in the schema.
  const images: [SanityImageField, null, SanityImageField] = [data?.image1, null, data?.image3];
  // Optional phone-only crops for slides 1 and 3 (Studio "Image 1/3
  // (Mobile)"); each falls back to its desktop image.
  const mobileImages: [SanityImageField, null, SanityImageField] = [
    data?.image1Mobile,
    null,
    data?.image3Mobile,
  ];

  return (
    <section
      ref={sectionRef}
      className={s.section}
      aria-label={categoryTitle}
      data-snap-section
      data-scroll-pin={pin || undefined}
      data-first={isFirst || undefined}
      data-last={isLast || undefined}
      data-current={(pin && isCurrent) || undefined}
    >
      {/* Plain content wrapper — sections used to pin (position: sticky)
         and drift as the next one covered it, but that's been removed;
         this class now just holds layout (see .sectionViews in
         anchor-carousel-section.module.css). data-snap-section above is
         unrelated to that and stays either way — it's what drives
         section-boundary scroll snapping (home-scroll-snap.tsx). */}
      <div className={s.sectionViews}>
      {images.map((image, i) => {
        if (i === 1) {
          return (
            <div
              key={i}
              className={`${s.slide} ${s.slideWhite}`}
              data-active={i === activeIndex}
              data-white-slide
            >
              {/* Centered on the grid rather than the viewport, so it
                  lines up with everything else built on --grid-columns
                  (footer, floating logo, etc.) — spans a fixed number of
                  columns, horizontally + vertically centered. */}
              <div className={s.introIconGrid} aria-hidden="true">
                <div className={s.introIconBox}>
                  <NextImage
                    src={iconSrc}
                    alt=""
                    fill
                    sizes="(min-width: 769px) 33vw, 100vw"
                    className={s.introIcon}
                  />
                </div>
              </div>
            </div>
          );
        }
        const src = urlForImage(image)?.url();
        const mobileSrc = urlForImage(mobileImages[i])?.url();
        const tone = i === 0 ? tones[0] : tones[1];
        return (
          <div key={i} className={s.slide} data-active={i === activeIndex}>
            {src && mobileSrc ? (
              <SlidePicture
                src={src}
                mobileSrc={mobileSrc}
                alt={image?.alt || sectionName}
                priority={i === 0}
                lqip={image?.lqip}
                mobileLqip={mobileImages[i]?.lqip}
              />
            ) : src || mobileSrc ? (
              <FadeImage
                src={(src || mobileSrc)!}
                alt={image?.alt || sectionName}
                fill
                priority={i === 0}
                sizes="100vw"
                className={s.slideImage}
                lqip={src ? image?.lqip : mobileImages[i]?.lqip}
              />
            ) : (
              <div className={s.slideTone} style={{ backgroundColor: tone }} />
            )}
          </div>
        );
      })}

      {/* All 3 views' text shares one centered treatment — same size,
          same position, crossfading with the active slide. The intro
          view (index 1) sits on the flat white background, so it gets
          dark text instead of the white text the image/tone views use. */}
      <Track pin={pin}>
      <div className={s.textOverlay}>
        <p className={s.overlayText} data-active={activeIndex === 0}>
          {`(${sectionName})`}
        </p>
        <p className={`${s.overlayText} ${s.overlayTextOnWhite}`} data-active={activeIndex === 1}>
          {introText}
        </p>
        <p className={s.overlayText} data-active={activeIndex === 2}>
          {descriptionText}
        </p>
      </div>

      <div className={s.content} data-on-white={activeIndex === 1}>
        <div className={s.thumbnails}>
          {images.map((image, i) => {
            if (i === 1) {
              return (
                <button
                  key={i}
                  type="button"
                  className={`${s.thumbnail} ${s.thumbnailWhite}`}
                  data-active={i === activeIndex}
                  onClick={() => setActiveIndex(i)}
                  aria-pressed={i === activeIndex}
                  aria-label={`Show view ${i + 1} of ${categoryTitle}`}
                >
                  <NextImage
                    src={iconSrc}
                    alt=""
                    fill
                    sizes="48px"
                    className={s.thumbnailIcon}
                  />
                </button>
              );
            }
            const src = urlForImage(image)?.width(240).height(320).fit("crop").url();
            const tone = i === 0 ? tones[0] : tones[1];
            return (
              <button
                key={i}
                type="button"
                className={s.thumbnail}
                data-active={i === activeIndex}
                onClick={() => setActiveIndex(i)}
                aria-pressed={i === activeIndex}
                aria-label={`Show view ${i + 1} of ${categoryTitle}`}
              >
                {src ? (
                  <FadeImage
                    src={src}
                    alt=""
                    fill
                    sizes="60px"
                    className={s.thumbnailImage}
                    lqip={image?.lqip}
                  />
                ) : (
                  <span className={s.thumbnailTone} style={{ backgroundColor: tone }} />
                )}
                {/* Thumbnail 1 (image1 view) carries the section title at
                    4px; thumbnail 3 (image3/description view) carries the
                    description copy at 1px. Thumbnail 2 (intro/icon view)
                    stays text-free. */}
                {i === 0 && (
                  <span className={`${s.thumbnailLabel} ${s.thumbnailLabelTitle}`}>
                    {`(${sectionName})`}
                  </span>
                )}
                {i === 2 && (
                  <span className={`${s.thumbnailLabel} ${s.thumbnailLabelDescription}`}>
                    {descriptionText}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {link?.url && (
          <div className={s.linkRow}>
            <SanityLink link={link}>{link.label || `Shop ${categoryTitle}`}</SanityLink>
          </div>
        )}
      </div>
      </Track>
      </div>
    </section>
  );
}

// Art-directed slide image: the mobile crop below 769px, desktop above,
// in one <picture> so each device only downloads its own file.
// Same blur-then-fade as FadeImage: the LQIP for whichever image this
// screen size gets sits underneath until the real one has loaded.
function SlidePicture({
  src,
  mobileSrc,
  alt,
  priority,
  lqip,
  mobileLqip,
}: {
  src: string;
  mobileSrc: string;
  alt: string;
  priority: boolean;
  lqip?: string | null;
  mobileLqip?: string | null;
}) {
  const [loaded, setLoaded] = useState(false);
  // Catches images that finished loading (cache) before hydration.
  const imgRef = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth) setLoaded(true);
  }, []);
  const common = { alt, fill: true, sizes: "100vw", priority };
  const {
    props: { srcSet: desktopSrcSet },
  } = getImageProps({ ...common, src });
  const {
    props: { srcSet: mobileSrcSet, ...rest },
  } = getImageProps({ ...common, src: mobileSrc });
  return (
    <>
      {lqip && (
        <span className={`fade-image__lqip ${s.desktopOnlyBlock}`} aria-hidden="true">
          <span style={{ backgroundImage: `url(${lqip})` }} />
        </span>
      )}
      {(mobileLqip || lqip) && (
        <span className={`fade-image__lqip ${s.mobileOnlyBlock}`} aria-hidden="true">
          <span style={{ backgroundImage: `url(${mobileLqip || lqip})` }} />
        </span>
      )}
    <picture>
      {/* Unoptimized images have no srcSet, so fall back to the file itself. */}
      <source media="(min-width: 769px)" srcSet={desktopSrcSet || src} sizes="100vw" />
      <source media="(max-width: 768px)" srcSet={mobileSrcSet || mobileSrc} sizes="100vw" />
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
      <img
        {...rest}
        ref={imgRef}
        className={`fade-image ${s.slideImage}`}
        data-loaded={loaded}
        onLoad={() => setLoaded(true)}
      />
    </picture>
    </>
  );
}

// ?scroll-pin: the title and thumbnails share one 80px row (the
// thumbnails' height, title centred on it) that sticks to the screen's
// centre inside a track 20px in from the section's edges. Defined outside
// the section so React keeps the same component between renders (no
// remounting the thumbnails).
function Track({ pin, children }: { pin: boolean; children: ReactNode }) {
  return pin ? (
    <div className={s.pinTrack}>
      <div className={s.pinRow}>{children}</div>
    </div>
  ) : (
    <>{children}</>
  );
}
