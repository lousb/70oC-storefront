import { stegaClean } from "@sanity/client/stega";
import { sanityFetch } from "../data/sanity";
import { ANCHOR_NAMES_QUERY } from "../data/sanity/queries";
import { builtInIcon, type AnchorIcon } from "./anchor-icons";

export { builtInIcon, type AnchorIcon };

// The 6 anchors' permanent section IDs (what products/stories store as
// `category`, and what #anchor links key off). Mirrors HOME_CATEGORIES in
// studio/src/constants.ts. Each anchor's display name AND icon are
// editable on the Home singleton, so never derive either from the ID
// directly - go through getAnchors().
export const ANCHOR_KEYS = [
  "PRESSURE",
  "FLOW",
  "MOMENTUM",
  "REPETITION",
  "BALANCE",
  "BLOOM",
] as const;

const titleCase = (key: string) => key.charAt(0) + key.slice(1).toLowerCase();

export type AnchorItem = {
  /** Permanent section ID, e.g. "PRESSURE". */
  key: string;
  /** Display name (Studio "Anchor Name", falls back to "Pressure"). */
  label: string;
  icon: AnchorIcon;
};

export type Anchors = {
  /** Section ID -> display name. */
  labels: Record<string, string>;
  /** Section ID -> icon. */
  icons: Record<string, AnchorIcon>;
  /** Anchors in the editor's Home order. */
  items: AnchorItem[];
  /** Display names in Home order, for filter menus. */
  ordered: string[];
};

// An uploaded icon is the fine line art, which goes hairline and faint
// at badge size (footer, product icon row, reviews). When the upload is
// one of the six built-in designs (its file is named after it, e.g.
// bloom.png), the matching crisp white badge SVG is used for the small
// spots instead, so they match the Set-Up-Components footer. Any other
// upload is used as is.
const BADGE_SLUGS = ["pressure", "flow", "momentum", "repetition", "balance", "bloom"];

function uploadedIcon(url: string, filename?: string | null): AnchorIcon {
  const slug = filename?.replace(/\.[a-z0-9]+$/i, "").toLowerCase();
  if (slug && BADGE_SLUGS.includes(slug)) {
    return { src: url, badgeSrc: `/icons/categories/${slug}.svg`, badgeIsBlack: false };
  }
  return { src: url, badgeSrc: url, badgeIsBlack: true };
}

export async function getAnchors(): Promise<Anchors> {
  const { data } = await sanityFetch({ query: ANCHOR_NAMES_QUERY, stega: false });

  const labels: Record<string, string> = {};
  const icons: Record<string, AnchorIcon> = {};
  for (const key of ANCHOR_KEYS) {
    labels[key] = titleCase(key);
    icons[key] = builtInIcon(key.toLowerCase());
  }
  for (const section of data ?? []) {
    const key = section?.sectionName ? stegaClean(section.sectionName) : null;
    if (!key) continue;
    const name = section?.anchorName?.trim();
    const preset = section?.icon ? stegaClean(section.icon) : null;
    if (name) labels[key] = name;
    if (section?.iconUrl) icons[key] = uploadedIcon(section.iconUrl, section.iconFile);
    else if (preset) icons[key] = builtInIcon(preset.toLowerCase());
  }

  const order = (data ?? [])
    .map((s) => (s?.sectionName ? stegaClean(s.sectionName) : null))
    .filter((k): k is string => !!k && k in labels);
  const keys = order.length === ANCHOR_KEYS.length ? order : [...ANCHOR_KEYS];
  const items = keys.map((key) => ({ key, label: labels[key], icon: icons[key] }));

  return { labels, icons, items, ordered: items.map((i) => i.label) };
}

export function anchorLabel(anchors: Anchors, key: string | null | undefined) {
  if (!key) return null;
  return anchors.labels[key] ?? titleCase(key);
}

export function anchorIcon(
  anchors: Anchors,
  key: string | null | undefined,
): AnchorIcon | null {
  if (!key) return null;
  return anchors.icons[key] ?? builtInIcon(key.toLowerCase());
}
