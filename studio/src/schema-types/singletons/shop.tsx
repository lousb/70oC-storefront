import { defineField, defineType } from "sanity";

export const shop = defineType({
  name: "shop",
  type: "document",
  __experimental_formPreviewTitle: false,
  fields: [
    // Order of products on the Shop page (/products), dragged into place
    // in Studio > Products > Product Order (17 Dec).
    defineField({
      name: "productOrder",
      title: "Product Order",
      description:
        "Drag to set the order products appear in on the Shop page. Products not in this list show after these, A to Z.",
      type: "array",
      of: [
        {
          type: "reference",
          to: [{ type: "product" }],
          weak: true,
          options: {
            filter: "store.isDeleted != true",
            disableNew: true,
          },
        },
      ],
      validation: (Rule) => Rule.unique(),
    }),
    // Not used by the Shop page; hidden, data kept.
    defineField({
      name: "pageBuilder",
      title: "Page builder",
      type: "array",
      hidden: true,
      of: [{ type: "contentRow" }],
    }),
    defineField({
      name: "pageSeo",
      type: "pageSeo",
    }),
  ],
  preview: {
    prepare: () => ({ title: "Product Order" }),
  },
});