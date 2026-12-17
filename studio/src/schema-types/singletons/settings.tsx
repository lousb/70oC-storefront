import { CogIcon } from "@sanity/icons";
import { defineField, defineType } from "sanity";

/**
 * Settings schema Singleton.  Singletons are single documents that are displayed not in a collection, handy for things like site settings and other global configurations.
 * Learn more: https://www.sanity.io/docs/create-a-link-to-a-single-edit-page-in-your-main-document-type-list
 */

export const settings = defineType({
  name: "settings",
  type: "document",
  icon: CogIcon,
  fieldsets: [
    {
      name: "popup",
      title: "Newsletter Pop-up",
      description: "Turn the pop-up on or off, and change its image and text.",
      options: { collapsible: true, collapsed: false },
    },
  ],
  fields: [
    defineField({
      name: "title",
      type: "string",
      description: "The title of your storefront.",
      validation: (rule) => rule.required(),
    }),
    // Community (/archive) on/off, 17 Dec: not ready for launch yet.
    defineField({
      name: "hideCommunity",
      title: "Hide Community page",
      description:
        "Turn on to hide Community: it's taken out of the menu and its pages show the 404 page. Turn off to bring it back.",
      type: "boolean",
      initialValue: false,
    }),
    defineField({
      name: "header",
      type: "header",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "footer",
      type: "footer",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "splashText",
      title: "Entrance Splash Text",
      description: "The sentence on the Enter Site splash. Line breaks are kept.",
      type: "text",
      rows: 3,
    }),
    defineField({
      name: "splashEnterLabel",
      title: "Entrance Splash Label",
      description: 'The button that enters the site. Defaults to "Continue".',
      type: "string",
    }),
    defineField({
      name: "splashGallery",
      title: "Entrance Splash Gallery",
      description:
        "Images that trail behind the cursor on the Enter Site splash, in this order (drag to reorder).",
      type: "array",
      of: [
        {
          type: "image",
          options: { hotspot: true },
          fields: [defineField({ name: "alt", title: "Alt text", type: "string" })],
        },
      ],
      options: { layout: "grid" },
    }),
    // Newsletter sign-up pop-up (Set-Up-Components/popup/Pop-Up.pdf), 17 Dec.
    defineField({
      name: "popupEnabled",
      title: "Show pop-up",
      fieldset: "popup",
      description:
        "Shows once per visitor, 10 seconds after they arrive. Sign-ups go to Omnisend.",
      type: "boolean",
      initialValue: true,
    }),
    defineField({
      name: "popupImage",
      title: "Image",
      fieldset: "popup",
      description: "Top of the pop-up. Portrait works best.",
      type: "image",
      options: { hotspot: true },
      fields: [defineField({ name: "alt", title: "Alt text", type: "string" })],
    }),
    defineField({
      name: "popupText",
      title: "Text",
      fieldset: "popup",
      description: "The sign-up message. Line breaks are kept.",
      type: "text",
      rows: 4,
    }),
    defineField({
      name: "defaultProductInformation",
      description: "These fields show on every product page unless overwritten",
      type: "array",
      of: [{ type: "productInformation" }],
    }),
    defineField({
      name: "metadataBase",
      type: "url",
      validation: (rule) => rule.required().uri({ scheme: ["http", "https"] }),
      description: (
        <span>
          {
            "The base url of your website. It should include protocol and full domain name. example -> https://mydomain.com"
          }
          <a
            href="https://nextjs.org/docs/app/api-reference/functions/generate-metadata#metadatabase"
            rel="noreferrer noopener"
            target="_blank"
          >
            More information
          </a>
        </span>
      ),
    }),
  ],
  preview: {
    prepare() {
      return {
        title: "Settings",
      };
    },
  },
});
