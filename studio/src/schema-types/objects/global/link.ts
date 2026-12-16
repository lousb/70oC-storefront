import { LinkIcon } from "@sanity/icons";
import { defineField, defineType } from "sanity";

/**
 * Link schema object. This link object lets the user first select the type of link and then
 * then enter the URL, page reference, or post reference - depending on the type selected.
 * "No Link" is a first-class choice here (rather than just leaving the
 * whole object untouched) so an editor has an explicit way to say "this
 * shouldn't link anywhere" - useful anywhere this type is used optionally,
 * like objects/home/home-section.ts's Link field. It resolves to a null
 * url on the frontend (see linkFields in the storefront's
 * data/sanity/queries.ts), which every current consumer already treats
 * as "don't render a link".
 * Learn more: https://www.sanity.io/docs/object-type
 */

export const link = defineType({
  name: "link",
  title: "Link",
  type: "object",
  icon: LinkIcon,
  fields: [
    defineField({
      name: "linkType",
      title: "Link Type",
      type: "string",
      initialValue: "url",
      validation: (rule) => rule.required(),
      options: {
        list: [
          { title: "No Link", value: "none" },
          { title: "URL", value: "href" },
          { title: "Email", value: "email" },
          { title: "Home", value: "home" },
          { title: "PLP - All Products", value: "plp" },
          { title: "Shop - Product Category", value: "productCategory" },
          { title: "Page", value: "page" },
          { title: "Product", value: "product" },
          { title: "Collection", value: "collection" },
        ],
        layout: "radio",
      },
    }),
    defineField({
      name: "href",
      title: "URL",
      type: "url",
      hidden: ({ parent }) => parent?.linkType !== "href",
      validation: (rule) =>
        // Custom validation to ensure URL is provided if the link type is 'href'.
        // mailto: and tel: are allowed too (footer email links).
        rule.uri({ scheme: ["http", "https", "mailto", "tel"] }).custom((value, context: any) => {
          if (context.parent?.linkType === "href" && !value) {
            return "URL is required when Link Type is URL";
          }
          return true;
        }),
    }),
    defineField({
      name: "email",
      title: "Email Address",
      type: "string",
      description: "Opens the visitor's email app, e.g. hello@70oc.com",
      hidden: ({ parent }) => parent?.linkType !== "email",
      validation: (rule) =>
        rule.custom((value, context: any) => {
          if (context.parent?.linkType !== "email") return true;
          if (!value) return "Email address is required when Link Type is Email";
          return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? true : "That doesn't look like an email address";
        }),
    }),
    defineField({
      name: "page",
      title: "Page",
      type: "reference",
      weak: true,
      to: [{ type: "page" }, { type: "legalPage" }],
      hidden: ({ parent }) => parent?.linkType !== "page",
      validation: (rule) =>
        // Custom validation to ensure page reference is provided if the link type is 'page'
        rule.custom((value, context: any) => {
          if (context.parent?.linkType === "page" && !value) {
            return "Page reference is required when Link Type is Page";
          }
          return true;
        }),
    }),
    defineField({
      name: "productCategory",
      title: "Product Category",
      type: "reference",
      weak: true,
      to: [{ type: "productCategory" }],
      description: "Opens the shop filtered to this category.",
      hidden: ({ parent }) => parent?.linkType !== "productCategory",
      validation: (rule) =>
        rule.custom((value, context: any) => {
          if (context.parent?.linkType === "productCategory" && !value) {
            return "Pick a Product Category";
          }
          return true;
        }),
    }),
    defineField({
      name: "product",
      title: "Product",
      type: "reference",
      weak: true,
      to: [{ type: "product" }],
      hidden: ({ parent }) => parent?.linkType !== "product",
      validation: (rule) =>
        // Custom validation to ensure post reference is provided if the link type is 'product'
        rule.custom((value, context: any) => {
          if (context.parent?.linkType === "product" && !value) {
            return "Product reference is required when Link Type is Product";
          }
          return true;
        }),
    }),
    defineField({
      name: "collection",
      title: "Collection",
      type: "reference",
      weak: true,
      to: [{ type: "collection" }],
      hidden: ({ parent }) => parent?.linkType !== "collection",
      validation: (rule) =>
        // Custom validation to ensure post reference is provided if the link type is 'collection'
        rule.custom((value, context: any) => {
          if (context.parent?.linkType === "collection" && !value) {
            return "Collection reference is required when Link Type is Collection";
          }
          return true;
        }),
    }),
    defineField({
      name: "label",
      title: "Display Label",
      type: "string",
      description:
        "The label of the link. Required when it's a raw URL, otherwise the label will default to the name of the referenced link.",
      validation: (rule) =>
        // Custom validation to ensure the Display label is provided if the link type is 'href'
        rule.custom((value, context: any) => {
          if (context.parent?.linkType === "href" && !value) {
            return "Name for URL is required when Link Type is URL";
          }
          return true;
        }),
    }),
    defineField({
      name: "openInNewTab",
      title: "Open in new tab",
      type: "boolean",
      validation: (rule) => rule.required(),
      initialValue: false,
    }),
  ],
  preview: {
    select: {
      linkType: "linkType",
      label: "label",
      pageName: "page.name",
      pageTitle: "page.title",
      categoryName: "productCategory.title",
      productName: "product.store.title",
      collectionName: "collection.store.title",
      href: "href",
      email: "email",
      pageSlug: "page.slug.current",
      productSlug: "product.store.slug.current",
      collectionSlug: "collection.store.slug.current",
    },
    prepare(selection) {
      if (selection.linkType === "none" || !selection.linkType) {
        return { title: "No Link" };
      }

      const title =
        selection.label ??
        (selection.linkType === "email"
          ? selection.email
          : selection.linkType === "home"
          ? "Home Page"
          : selection.linkType === "plp"
            ? "All Products Page"
            : selection.linkType === "page"
              ? selection.pageName ?? selection.pageTitle
              : selection.linkType === "productCategory"
                ? selection.categoryName
              : selection.linkType === "product"
                ? selection.productName
                : selection.linkType === "collection"
                  ? selection.collectionName
                  : "NO NAME FOUND");

      const subtitle =
        selection.linkType === "href"
          ? `-> ${selection.href}`
          : selection.linkType === "email"
            ? `-> mailto:${selection.email ?? ""}`
          : selection.linkType === "home"
            ? `-> /`
            : selection.linkType === "plp"
              ? "-> /collections/all"
              : selection.linkType === "page"
                ? `-> /${selection.pageSlug}`
                : selection.linkType === "productCategory"
                  ? `-> /products (${selection.categoryName ?? "category"})`
                : selection.linkType === "product"
                  ? `-> /products/${selection.productSlug}`
                  : selection.linkType === "collection"
                    ? `-> /collections/${selection.collectionSlug}`
                    : "";
      return { title, subtitle };
    },
  },
});
