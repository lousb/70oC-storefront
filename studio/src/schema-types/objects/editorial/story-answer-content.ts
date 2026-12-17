import { defineArrayMember, defineType } from "sanity";

// Rich text for a Question block's Answer. Deliberately minimal to match
// the story layout: paragraphs only (no headings / lists), bold/italic,
// and inline Footnotes. Indenting is the editor's choice per paragraph
// (17 Dec): pick "Indented paragraph" in the style menu. It used to
// happen automatically to every paragraph after the first.
export const storyAnswerContent = defineType({
  name: "storyAnswerContent",
  title: "Answer",
  type: "array",
  of: [
    defineArrayMember({
      type: "block",
      styles: [
        { title: "Paragraph", value: "normal" },
        { title: "Indented paragraph", value: "indent" },
      ],
      lists: [],
      marks: {
        decorators: [
          { title: "Bold", value: "strong" },
          { title: "Italic", value: "em" },
        ],
        annotations: [],
      },
      of: [defineArrayMember({ type: "storyFootnote" })],
    }),
  ],
});
