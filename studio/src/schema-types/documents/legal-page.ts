import { DocumentTextIcon } from "@sanity/icons";
import { defineArrayMember, defineField, defineType } from "sanity";

/**
 * Legal / information page (Privacy Policy, Terms & Conditions, Shipping
 * and Returns...). Laid out per Set-Up-Components/Privacy: centred serif
 * title + "Last updated", a large serif introduction, then numbered
 * sections (01, 02...) each with a heading and a body.
 *
 * Body styles, as in the reference:
 * - Normal: body text (sans)
 * - Serif: a serif lead-in line, e.g. "We use your personal data to:"
 * - Subheading: serif sub-heading inside a section
 * - Bullet list: sans, indented
 *
 * Served at /<slug>, and pickable as a "Page" in any link (footer etc).
 */
export const legalPage = defineType({
  name: "legalPage",
  title: "Legal Page",
  type: "document",
  icon: DocumentTextIcon,
  fields: [
    defineField({
      name: "title",
      title: "Title",
      type: "string",
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: "slug",
      title: "Slug",
      type: "slug",
      description: "The page's address, e.g. privacy-policy -> /privacy-policy.",
      options: { source: "title" },
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: "lastUpdated",
      title: "Last Updated",
      type: "date",
      description: 'Shown under the title as "Last updated on July 29, 2026".',
    }),
    defineField({
      name: "intro",
      title: "Introduction",
      type: "text",
      rows: 4,
      description: "Large serif paragraph under the title.",
    }),
    defineField({
      name: "sections",
      title: "Sections",
      type: "array",
      description: "Numbered automatically (01, 02...) in this order.",
      of: [
        defineArrayMember({
          type: "object",
          name: "legalSection",
          title: "Section",
          fields: [
            defineField({
              name: "heading",
              title: "Heading",
              type: "string",
              validation: (Rule) => Rule.required(),
            }),
            defineField({
              name: "body",
              title: "Body",
              type: "array",
              of: [
                defineArrayMember({
                  type: "block",
                  styles: [
                    { title: "Normal", value: "normal" },
                    { title: "Serif", value: "serif" },
                    { title: "Subheading", value: "h4" },
                  ],
                  lists: [{ title: "Bullet", value: "bullet" }],
                  marks: {
                    decorators: [
                      { title: "Bold", value: "strong" },
                      { title: "Italic", value: "em" },
                    ],
                    annotations: [
                      defineArrayMember({
                        name: "link",
                        type: "object",
                        title: "Link",
                        fields: [
                          defineField({
                            name: "href",
                            title: "URL",
                            type: "string",
                            description: "e.g. https://... , mailto:... or /shop",
                          }),
                        ],
                      }),
                    ],
                  },
                }),
              ],
            }),
          ],
          preview: {
            select: { title: "heading" },
          },
        }),
      ],
    }),
    defineField({
      name: "pageSeo",
      type: "pageSeo",
    }),
  ],
  preview: {
    select: { title: "title", slug: "slug.current" },
    prepare: ({ title, slug }) => ({
      title: title || "Untitled",
      subtitle: slug ? `/${slug}` : undefined,
    }),
  },
});
