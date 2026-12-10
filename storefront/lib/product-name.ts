/**
 * Product names are one free-text field in Studio ("Product Name"), e.g.
 * "Pressure 001 - Sauna Hair Mask (10 Pack)". Several layouts show the
 * name on two lines (a small label line, then the title), so the text
 * before the first " - " becomes the label and the rest the title. A name
 * with no " - " is all title, with no label.
 */
export type SplitName = { label: string | null; title: string };

export function splitProductName(name: string): SplitName {
  const trimmed = name.trim();
  const i = trimmed.indexOf(" - ");
  if (i === -1) return { label: null, title: trimmed };
  const label = trimmed.slice(0, i).trim();
  const title = trimmed.slice(i + 3).trim();
  return title ? { label: label || null, title } : { label: null, title: label };
}
