import "../styles/globals.css";

import type { Metadata } from "next";
import { VisualEditing } from "next-sanity/visual-editing";
import { draftMode } from "next/headers";
import { Toaster } from "sonner";
import { Analytics } from "@vercel/analytics/next"

import { DraftModeToast } from "./draft-mode-toast";

import { sanityFetch, SanityLive } from "../data/sanity";
import {
  ALL_PRODUCTS_QUERY,
  HOME_QUERY,
  SETTINGS_QUERY,
  SPLASH_QUERY,
  POPUP_QUERY,
} from "../data/sanity/queries";
import { NewsletterPopup } from "../components/newsletter-popup";
import type { ProductAnchorMap } from "./_cart/product-anchors";
import { getAnchors, anchorLabel } from "../lib/anchors";
import { splitProductName } from "../lib/product-name";
import { resolveOpenGraphImage, urlForImage } from "../sanity/utils";
import { handleError } from "./client-utils";

import GridOverlay from "../components/grid-overlay";
import { FogHoverOverlay } from "../components/lab/fog-hover/fog-hover-overlay";
import { EntranceOverlay } from "../components/entrance-overlay";
import { ConditionalFooter } from "../components/conditional-footer";
import { Footer } from "../components/footer";
import { FloatingLogo } from "../components/floating-logo";
import { OnWhiteDetector } from "../components/on-white-detector";
import { NavDirection } from "../components/nav-direction";
import { LoadingCursor } from "../components/loading-cursor";
import { HeaderContent } from "../components/header-content";
import localFont from 'next/font/local'
import { CartProvider } from "./_cart/cart-context";
import { MobilePanelProvider } from "../components/mobile-panel-context";
import s from "./layout.module.css";

import { ViewTransitions } from 'next-view-transitions'
import LenisProvider from "../components/lenis-provider";
import {
  GoogleTagManager,
  GoogleTagManagerNoScript,
} from "../components/google-tag-manager";
import { Suspense } from "react";

// Real ABC Rom trial font file, dropped into public/fonts/. Only a
// Regular weight is provided (trial), so there's a single face here —
// add more src entries (with weight/style) if further weights arrive.
// Exposed as --font-abc-rom, referenced from styles/globals.css.
const abcRom = localFont({
  src: '../public/fonts/ABCROM-Regular-Trial.otf',
  variable: '--font-abc-rom',
  display: 'swap',
})


/**
 * Generate metadata for the page.
 * Learn more: https://nextjs.org/docs/app/api-reference/functions/generate-metadata#generatemetadata-function
 */
export async function generateMetadata(): Promise<Metadata> {
  const [{ data: settings }, { data: home }] = await Promise.all([
    sanityFetch({
      query: SETTINGS_QUERY,
      // Metadata should never contain stega
      stega: false,
    }),
    sanityFetch({
      query: HOME_QUERY,
      // Metadata should never contain stega
      stega: false,
    }),
  ]);
  const title = settings?.title || "70oC";
  const description = home?.pageSeo?.description || settings?.title || "70oC";

  const ogImage = resolveOpenGraphImage(home?.pageSeo?.ogImage);
  let metadataBase: URL | undefined = undefined;
  try {
    metadataBase = settings?.metadataBase
      ? new URL(settings.metadataBase)
      : undefined;
  } catch {
    // ignore
  }
  return {
    metadataBase,
    // Canonical = this page's own path on the Site Settings address
    // (https://70oc.com), so the vercel.app copy and ?category= / ?anchor=
    // links don't compete with the live site in Google. "./" resolves per
    // page. Left off until an address is set.
    ...(metadataBase ? { alternates: { canonical: "./" } } : {}),
    title: {
      template: `%s | ${title}`,
      default: title,
    },
    description: description,
    openGraph: {
      images: ogImage ? [ogImage] : [],
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isEnabled: isDraftMode } = await draftMode();
  const [{ data: splash }, { data: popup }] = await Promise.all([
    sanityFetch({ query: SPLASH_QUERY, stega: false }),
    sanityFetch({ query: POPUP_QUERY, stega: false }),
  ]);
  const splashImages = (splash?.images ?? []).flatMap((img) =>
    img?.url ? [{ url: img.url, width: img.width ?? 1, height: img.height ?? 1 }] : [],
  );

  return (
    <ViewTransitions>
    <html lang="en-AU" className={abcRom.variable}>
      <body>
        {/* Analytics: skipped in Draft Mode so editors previewing in
            Studio don't show up in 70oC's data. */}
        {!isDraftMode && (
          <>
            <GoogleTagManagerNoScript />
            <GoogleTagManager />
          </>
        )}
        {/* Basic entrance animation, first visit / refresh only — see component comment. */}
        <EntranceOverlay
          images={splashImages}
          text={splash?.splashText}
          enterLabel={splash?.splashEnterLabel}
        />
        {/* Newsletter sign-up pop-up: first visit, 10s after entering
            (components/newsletter-popup.tsx, Site Settings > Newsletter Pop-up). */}
        <NewsletterPopup
          enabled={popup?.enabled !== false}
          text={popup?.text}
          imageUrl={popup?.image?.asset ? urlForImage(popup.image)?.url() : null}
          imageAlt={popup?.image?.alt}
          imageLqip={popup?.image?.lqip}
        />
        {/* Dev aid: Option/Alt + G toggles a red grid overlay to check layout against the column grid. */}
        <GridOverlay />
        {/* Test aid: add ?fog-hover to any URL for the sauna fog over the site (?fog-hover=off to stop). Loads nothing unless switched on. */}
        <FogHoverOverlay />
        {/* Floating, fixed "70°C" wordmark — first piece of the header. */}
        <FloatingLogo />
        {/* Home: flips the logo / header items to black over white slides. */}
        <OnWhiteDetector />
        {/* Tells the page transition which way to run (back / forward). */}
        <NavDirection />
        {/* "Loading" beside the mouse while a page is loading. */}
        <Suspense fallback={null}>
          <LoadingCursor />
        </Suspense>
        {/* The <Toaster> component is responsible for rendering toast notifications used in /app/client-utils.ts and /app/components/DraftModeToast.tsx */}
        <Toaster />
        {isDraftMode && (
          <>
            <DraftModeToast />
            {/*  Enable Visual Editing, only to be rendered when Draft Mode is enabled */}
            <VisualEditing />
          </>
        )}
        {/* The <SanityLive> component is responsible for making all sanityFetch calls in your application live, so should always be rendered. */}
        <SanityLive onError={handleError} />
        {/* We'll keep a static store to demonstrate functionality. For a complete e-commerce solution, the cart should have server state in the form of cookies */}
        <MobilePanelProvider>
        <CartProvider>
          <Header />
          <main>
            <Suspense fallback={null}>
            <LenisProvider>
              <div className="overlay"></div>
              <div className="overlay-shadow"></div>
              {children}
              </LenisProvider>
            </Suspense>
           </main>

          {/* Every route except home (which renders its own, as the
              final section of its scroll-snap sequence — see
              app/page.tsx) and /studio. Footer is rendered here (server
              side, where its own sanityFetch is allowed to run) and
              handed down as a prop — see conditional-footer.tsx for why
              it can't just be imported directly into that client
              component. */}
          <ConditionalFooter footer={<Footer sticky={false} />} />
        </CartProvider>
        </MobilePanelProvider>
        <Analytics />
      </body>
    </html>
    </ViewTransitions>
  );
}

export async function Header() {
  const [{ data: settings }, { data: products }, anchors] = await Promise.all([
    sanityFetch({ query: SETTINGS_QUERY }),
    sanityFetch({ query: ALL_PRODUCTS_QUERY, stega: false }),
    getAnchors(),
  ]);

  // Shopify handle -> "Pressure" / "001", for the cart's item lines.
  const productAnchors: ProductAnchorMap = {};
  for (const product of products ?? []) {
    if (!product.slug || !product.category) continue;
    productAnchors[product.slug] = {
      anchor: anchorLabel(anchors, product.category) ?? product.category,
      index: product.categoryPosition
        ? String(product.categoryPosition).padStart(3, "0")
        : "",
    };
  }
  // Studio "Product Name" wins over the auto "Pressure 001" line: the part
  // before " - " on the top line, the rest replaces the Shopify title.
  for (const product of products ?? []) {
    const name = product.productName?.trim();
    if (!product.slug || !name) continue;
    const { label, title } = splitProductName(name);
    productAnchors[product.slug] = { anchor: label ?? "", index: "", title };
  }

  return (
    <header className={s.header}>
      <HeaderContent
        headerDescription={settings?.header?.headerDescription}
        // Same _key: string vs null looseness footer.tsx already lives
        // with when passing this query result to SanityLink.
        footerInfoLinks={settings?.footer?.infoLinks as any}
        productAnchors={productAnchors}
        hideCommunity={settings?.hideCommunity === true}
      />
    </header>
  );
}
