import { Link } from "next-view-transitions";
import SanityLink from "./sanity-link";
import Newsletter from "./newsletter";
import FooterIconRow from "./footer-icon-row";
import { sanityFetch } from "../data/sanity";
import { SETTINGS_QUERY } from "../data/sanity/queries";
import { getAnchors } from "../lib/anchors";
import s from "./footer.module.css";

// Info links are 4 fixed, named fields in the schema (not a repeater), so
// we always know their labels even before an editor fills in the actual
// link — unlike Shop/Connect, which are free-form lists with no fixed
// labels to fall back on.
// Where each Information link goes when Site Settings has no link for it:
// the matching Legal Page (Studio > Legal Pages).
const INFO_LINK_DEFAULT_HREFS = {
  stockists: "/stockists",
  shippingAndReturns: "/shipping-and-returns",
  termsAndConditions: "/terms-and-conditions",
  privacyPolicy: "/privacy-policy",
} as const;

const INFO_LINK_LABELS = {
  stockists: "Stockists",
  shippingAndReturns: "Shipping and Returns",
  termsAndConditions: "Terms & Conditions",
  privacyPolicy: "Privacy Policy",
} as const;

// Number of placeholder rows to show for a free-form list column when
// Sanity has no links yet, so the grid still previews at roughly the
// right proportions (matches the counts in the Set-Up-Components mockup).
const SHOP_PLACEHOLDER_COUNT = 6;
const CONNECT_PLACEHOLDER_COUNT = 4;

function Placeholder({ children }: { children: React.ReactNode }) {
  return <span className={s.placeholder}>{children}</span>;
}

// `sticky` marks this as the home page's instance of the footer - true
// by default to match app/page.tsx's existing usage there, where it's
// the final stop in the section-boundary scroll-snap stack (see
// data-snap-section below and home-scroll-snap.tsx). The sitewide
// instance rendered by ConditionalFooter passes sticky={false} since
// it's a normal block at the end of an ordinary page, not part of that
// stack. (The name is a holdover from when this also drove a
// position: sticky "cover the previous section" effect, since removed -
// data-snap-section is the only thing it still gates.)
export async function Footer({ sticky = true }: { sticky?: boolean } = {}) {
  const [{ data: settings }, anchors] = await Promise.all([
    sanityFetch({ query: SETTINGS_QUERY }),
    getAnchors(),
  ]);

  const footer = settings?.footer;
  const shopLinks = footer?.shopLinks ?? [];
  const infoLinks = footer?.infoLinks;
  const connectLinks = footer?.connectLinks ?? [];

  return (
    <footer
      className={s.footer}
      data-snap-section={sticky ? "" : undefined}
    >
      <FooterIconRow items={anchors.items} />

      <div className={`${s.section} ${s.shop}`}>
        <h4 className={s.label}>Shop</h4>
        <ul role="list" className={s.list}>
          {shopLinks.length > 0
            ? shopLinks.map((link) => (
                <li key={link._key}>
                  <SanityLink link={link} arrow={false}>{link.label}</SanityLink>
                </li>
              ))
            : Array.from({ length: SHOP_PLACEHOLDER_COUNT }).map((_, i) => (
                <li key={i}>
                  <Placeholder>Shop link</Placeholder>
                </li>
              ))}
        </ul>
      </div>

      <div className={`${s.section} ${s.info}`}>
        <h4 className={s.label}>Information</h4>
        <ul role="list" className={s.list}>
          {(Object.keys(INFO_LINK_LABELS) as Array<keyof typeof INFO_LINK_LABELS>).map(
            (key) => {
              const link = infoLinks?.[key];
              return (
                <li key={key}>
                  {link?.url ? (
                    <SanityLink link={link} arrow={false}>{link.label ?? INFO_LINK_LABELS[key]}</SanityLink>
                  ) : (
                    <Link href={INFO_LINK_DEFAULT_HREFS[key]}>{INFO_LINK_LABELS[key]}</Link>
                  )}
                </li>
              );
            },
          )}
          {/* Extra Information links (e.g. Contact emails), Site Settings >
              Footer Info Links > More Information Links. */}
          {(infoLinks?.extraLinks ?? []).map((link) =>
            link?.url ? (
              <li key={link._key}>
                <SanityLink link={link} arrow={false}>{link.label}</SanityLink>
              </li>
            ) : null,
          )}
        </ul>
      </div>

      <div className={`${s.section} ${s.connect}`}>
        <h4 className={s.label}>Connect</h4>
        <ul role="list" className={s.list}>
          {connectLinks.length > 0
            ? connectLinks.map((link) => (
                <li key={link._key}>
                  <SanityLink link={link} arrow={false}>{link.label}</SanityLink>
                </li>
              ))
            : Array.from({ length: CONNECT_PLACEHOLDER_COUNT }).map((_, i) => (
                <li key={i}>
                  <Placeholder>Connect link</Placeholder>
                </li>
              ))}
        </ul>
      </div>

      <div className={`${s.section} ${s.newsletter}`}>
        <Newsletter />
      </div>
    </footer>
  );
}
