// Pure, client-safe icon helpers (no Sanity fetch imports), shared by
// lib/anchors.ts (server) and client components such as
// components/footer-icon-row.tsx.

/**
 * Where an anchor's icon artwork comes from. Two sizes are used on the
 * site:
 * - `src`: the fine line art (black on transparent) used large on Home,
 *   the shop hover and the product page's floating icon.
 * - `badgeSrc`: the small icon in the footer, product icon row and
 *   reviews. Built-in badges are white SVGs; an uploaded icon is used for
 *   both sizes, and since uploads are black line art `badgeIsBlack` tells
 *   each spot whether it needs to invert it.
 */
export type AnchorIcon = {
  src: string;
  badgeSrc: string;
  badgeIsBlack: boolean;
};

export function builtInIcon(slug: string): AnchorIcon {
  return {
    src: `/icons/02Icons/${slug}.png`,
    badgeSrc: `/icons/categories/${slug}.svg`,
    badgeIsBlack: false,
  };
}
