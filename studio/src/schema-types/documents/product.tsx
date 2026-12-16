import pluralize from "pluralize-esm";
import { defineField, defineType } from "sanity";
import { ShopifyIcon } from "../../components/shopify-icon";
import { ShopifyDocumentStatus } from "../../components/shopify/shopify-document-status";
import { HOME_CATEGORIES } from "../../constants";
import { AnchorCategoryInput } from "../../components/inputs/anchor-category-input";
import { getPriceRange } from "../../utils/get-price-range";

const GROUPS = [
  {
    default: true,
    name: "editorial",
    title: "Editorial",
  },
  {
    name: "shopifySync",
    title: "Shopify sync",
    icon: ShopifyIcon,
  },
];

export const product = defineType({
  name: "product",
  title: "Product",
  type: "document",
  groups: GROUPS,
  fields: [
    defineField({
      name: "titleProxy",
      title: "Title",
      type: "proxyString",
      options: { field: "store.title" },
    }),
    defineField({
      name: "slugProxy",
      title: "Slug",
      type: "proxyString",
      options: { field: "store.slug.current" },
    }),
    defineField({
      name: "productName",
      title: "Product Name",
      type: "string",
      group: "editorial",
      description:
        'The full name shown on the site, e.g. "Pressure 001 - Sauna Hair Mask (10 Pack)". Where a layout shows the name on two lines (product page, cart), the part before " - " is the small top line. Leave empty to use the Shopify title with the anchor and number.',
      validation: (Rule) => Rule.max(120),
    }),
    defineField({
      name: "category",
      title: "Anchor Category",
      type: "string",
      group: "editorial",
      description:
        "Which of the 6 Home anchors this product belongs to. Drives the shop's anchor filter and the product page's small icon. Optional, e.g. a kit that spans several anchors can be left empty.",
      options: {
        list: HOME_CATEGORIES,
        layout: "dropdown",
      },
      components: { input: AnchorCategoryInput },
    }),
    defineField({
      name: "productCategory",
      title: "Product Category",
      type: "reference",
      to: [{ type: "productCategory" }],
      group: "editorial",
      description:
        "Drives the shop's product category filter. Add or rename categories under Product Categories.",
    }),
    defineField({
      name: "hoverImage",
      title: "Hover Image",
      type: "image",
      options: { hotspot: true },
      group: "editorial",
      description:
        "Shown when hovering this product in the shop. Leave empty to use its anchor's Home Image 1.",
    }),
    defineField({
      name: "anchorIcons",
      title: "Hover Icons",
      type: "array",
      of: [{ type: "reference", to: [{ type: "anchorIcon" }] }],
      group: "editorial",
      description:
        "Up to 3, picked from Anchors (e.g. a kit spanning several anchors). Shown over the hover image in the shop and as the large rotating icon(s) in the centre of the product page. One icon shows full size; two or three stack top to bottom, each smaller. Leave empty for no icon.",
      validation: (Rule) => Rule.max(3).unique(),
    }),
    defineField({
      // Legacy single pick, replaced by Hover Icons above (still read by
      // the site if Hover Icons is empty).
      name: "anchorIcon",
      title: "Hover Icon (legacy)",
      type: "reference",
      to: [{ type: "anchorIcon" }],
      group: "editorial",
      hidden: true,
    }),
    defineField({
      // Legacy direct upload, replaced by the Anchor Icon pick above.
      name: "hoverIcon",
      title: "Hover Icon (legacy upload)",
      type: "image",
      hidden: true,
    }),
    defineField({
      name: "relatedProducts",
      title: "Related Products",
      description:
        "Up to 3 related products. Each shows as its category icon (at 25% opacity) next to this product's own icon under Add To Cart, linking to that product. A product with no Category set won't show an icon.",
      type: "array",
      of: [
        {
          type: "reference",
          to: [{ type: "product" }],
          options: {
            // Can't relate a product to itself.
            filter: ({ document }) => ({
              filter: "!(_id in [$id, $draftId])",
              params: {
                id: (document?._id ?? "").replace(/^drafts\./, ""),
                draftId: `drafts.${(document?._id ?? "").replace(/^drafts\./, "")}`,
              },
            }),
          },
        },
      ],
      validation: (Rule) => Rule.max(3).unique(),
      group: "editorial",
    }),
    defineField({
      name: "description",
      title: "Description",
      description: "Optional editorial description. Overrides the Shopify description on the storefront when set.",
      type: "text",
      rows: 4,
      group: "editorial",
    }),
    defineField({
      name: "details",
      title: "Details",
      description: "First row of the product page accordion. Line breaks are kept.",
      type: "text",
      rows: 4,
      group: "editorial",
    }),
    defineField({
      name: "ingredients",
      title: "Ingredients",
      type: "text",
      rows: 4,
      group: "editorial",
    }),
    defineField({
      name: "howToUse",
      title: "How To Use",
      type: "text",
      rows: 4,
      group: "editorial",
    }),
    defineField({
      name: "shipping",
      title: "Shipping",
      type: "text",
      rows: 4,
      group: "editorial",
    }),
    defineField({
      name: "whereWeLive",
      title: "Where We Live",
      type: "text",
      rows: 4,
      group: "editorial",
    }),
    // Older multi-entry Details setup, replaced by the plain "Details" text
    // field above (16 Dec). Hidden, not removed, so existing data is kept;
    // the storefront still falls back to it when Details is empty.
    defineField({
      name: "overwriteDefaultInformationFields",
      type: "string",
      hidden: true,
      group: "editorial",
      description:
        "Which information should be displayed?\n If set to 'No Defaults', only the fields set bellow will show up on the store.\n If set to 'Complement Defaults', the default information fields will also show.",
      options: {
        list: [
          { title: "No defaults", value: "noDefaults" },
          { title: "Complement Defaults", value: "complementDefaults" },
        ],
      },
    }),
    defineField({
      name: "productInformation",
      hidden: true,
      type: "array",
      of: [{ type: "productInformation" }],
      group: "editorial",
    }),
    defineField({
      name: "gallery",
      title: "Gallery",
      description:
        "This product's media. The Shopify image is not used on the storefront — the first item here is what's shown on product listings (Home, Shop, Collections) and is the main image on the product page. Toggle \"Use as hover image on product cards\" on at most one other item for the hover/alternate view on listings.",
      type: "array",
      of: [
        {
          type: "object",
          name: "galleryItem",
          fields: [
            defineField({
              name: "media",
              type: "media",
              validation: (Rule) => Rule.required(),
            }),
            defineField({
              name: "featuredHover",
              title: "Use as hover image on product cards",
              type: "boolean",
              initialValue: false,
            }),
          ],
          preview: {
            select: {
              mediaType: "media.mediaType",
              image: "media.image",
              featuredHover: "featuredHover",
            },
            prepare({ mediaType, image, featuredHover }) {
              return {
                title: featuredHover ? "⭐ Hover" : mediaType === "video" ? "Video" : "Image",
                media: image,
              };
            },
          },
        },
      ],
      validation: (Rule) =>
        Rule.custom((gallery: any[] | undefined) => {
          if (!gallery) return true;
          const featured = gallery.filter((item) => item.featuredHover);
          if (featured.length > 1) return "Only one item can be set as the hover image.";
          return true;
        }),
      group: "editorial",
    }),
    defineField({
      name: "store",
      title: "Shopify",
      type: "shopifyProduct",
      description: "Product data from Shopify (read-only)",
      group: "shopifySync",
    }),
  ],
  preview: {
    select: {
      isDeleted: "store.isDeleted",
      options: "store.options",
      previewImageUrl: "store.previewImageUrl",
      priceRange: "store.priceRange",
      status: "store.status",
      title: "store.title",
      productName: "productName",
      variants: "store.variants",
    },
    prepare(selection) {
      const {
        isDeleted,
        options,
        previewImageUrl,
        priceRange,
        status,
        title: shopifyTitle,
        productName,
        variants,
      } = selection;
      const title = productName?.trim() || shopifyTitle;

      const optionCount = options?.length;
      const variantCount = variants?.length;

      const description = [
        variantCount ? pluralize("variant", variantCount, true) : "No variants",
        optionCount ? pluralize("option", optionCount, true) : "No options",
      ];

      let subtitle = getPriceRange(priceRange);
      if (status !== "active") {
        subtitle = "(Unavailable in Shopify)";
      }
      if (isDeleted) {
        subtitle = "(Deleted from Shopify)";
      }

      return {
        description: description.join(" / "),
        subtitle,
        title,
        media: (
          <ShopifyDocumentStatus
            isActive={status === "active"}
            isDeleted={isDeleted}
            type="product"
            url={previewImageUrl}
            title={title}
          />
        ),
      };
    },
  },
});
