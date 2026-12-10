import { ImageIcon } from "@sanity/icons";
import { defineField, defineType } from "sanity";

/**
 * Anchor Icon: one piece of symbol artwork with its own name. Each Home
 * anchor picks one of these, so swapping an anchor's symbol, renaming a
 * symbol or replacing its artwork (e.g. a lighter line weight) is done
 * here once and updates everywhere it's used on the site.
 */
export const anchorIcon = defineType({
  name: "anchorIcon",
  title: "Anchor",
  type: "document",
  icon: ImageIcon,
  fields: [
    defineField({
      name: "name",
      title: "Name",
      type: "string",
      description: "What you call this symbol. Only used here in Studio.",
      validation: (Rule) => Rule.required().max(40),
    }),
    defineField({
      name: "image",
      title: "Icon",
      type: "image",
      description:
        "Black line art, SVG or transparent PNG. Shown on Home, the footer, the shop and product pages, and the reviews table.",
      options: { accept: "image/svg+xml,image/png" },
      validation: (Rule) => Rule.required(),
    }),
  ],
  preview: {
    select: { title: "name", media: "image" },
    prepare: ({ title, media }) => ({ title: title || "Untitled icon", media }),
  },
});
