import { TagIcon } from "@sanity/icons";
import { defineField, defineType } from "sanity";

/**
 * Product Category (e.g. "Hair Masks", "Discovery Kits"). Editors manage
 * the list themselves; each product picks one, and the shop page's
 * second filter is built from these, in the order set below.
 */
export const productCategory = defineType({
  name: "productCategory",
  title: "Product Category",
  type: "document",
  icon: TagIcon,
  fields: [
    defineField({
      name: "title",
      title: "Name",
      type: "string",
      description: "Shown in the shop page's category filter.",
      validation: (Rule) => Rule.required().max(40),
    }),
    defineField({
      name: "order",
      title: "Order",
      type: "number",
      description: "Optional. Lower numbers show first in the shop filter.",
    }),
  ],
  orderings: [
    {
      title: "Filter order",
      name: "filterOrder",
      by: [
        { field: "order", direction: "asc" },
        { field: "title", direction: "asc" },
      ],
    },
  ],
  preview: {
    select: { title: "title", order: "order" },
    prepare: ({ title, order }) => ({
      title: title || "Untitled",
      subtitle: typeof order === "number" ? `Order ${order}` : undefined,
    }),
  },
});
