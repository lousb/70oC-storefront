import { Link } from "next-view-transitions";
import s from "./floating-logo.module.css";

// The floating "70°C" wordmark: three independent SVG pieces (7 / 0 / OC)
// rather than one combined graphic, so each can be positioned (and later
// animated) on its own without warping as viewport height changes — sizing
// below is driven by vw, never vh.
//
// Plain <img> (not next/image) — these are simple static SVGs and
// next/image's optimizer doesn't handle SVG sources without extra config.
// Note: an <img>-sourced SVG can't inherit page CSS, so each SVG file
// hardcodes its own white fill rather than using currentColor here.
//
// Fixed + mix-blend-mode: difference on the layer means the mark is
// always legible against whatever's behind it (reads black on a white
// background, white on the black footer, etc.) with no manual color
// logic needed as the user scrolls.
//
// Each glyph is wrapped in its own Link to "/" with pointer-events
// re-enabled ONLY on that link — .layer and .gridLayer stay
// pointer-events: none, so the click target is exactly the visible
// SVG pixels, not the invisible space around/between them.
//
// This is only the logo — the rest of the header (nav, cart, links) is
// untouched and handled separately in <Header/>.
// Each glyph's own width / height (from its SVG viewBox).
const RATIOS: Record<string, string> = {
  "/logo/7.svg": "56 / 85",
  "/logo/0.svg": "83 / 87",
  "/logo/oc.svg": "143 / 87",
};

export function FloatingLogo({ decorative = false }: { decorative?: boolean } = {}) {
  // `decorative`: a non-interactive copy (plain spans, no links) for the
  // entrance splash, which shows the mark in its exact homepage position.
  //
  // Each glyph is a box shaped by its SVG (CSS mask), filled white. On
  // Home it turns black on its own over an anchor's white slide
  // (data-adapt, see components/on-white-detector.tsx); elsewhere the
  // layer's difference blend handles it.
  const Mark = ({ src }: { src: string }) => (
    <span
      data-adapt
      className={`${s.icon} ${s.glyph}`}
      style={{
        aspectRatio: RATIOS[src],
        maskImage: `url(${src})`,
        WebkitMaskImage: `url(${src})`,
      }}
    />
  );
  const Glyph = ({ className, src }: { className: string; src: string }) =>
    decorative ? (
      <span className={`${s.hit} ${className}`}>
        <Mark src={src} />
      </span>
    ) : (
      <Link href="/" aria-label="70oC — Home" className={`${s.hit} ${className}`}>
        <Mark src={src} />
      </Link>
    );

  return (
    <div
      className={s.layer}
      data-decorative={decorative || undefined}
      aria-hidden={decorative || undefined}
    >
      <Glyph className={s.seven} src="/logo/7.svg" />
      <div className={s.gridLayer}>
        <Glyph className={s.zero} src="/logo/0.svg" />
        <Glyph className={s.oc} src="/logo/oc.svg" />
      </div>
    </div>
  );
}
