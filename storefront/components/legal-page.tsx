import { stegaClean } from "@sanity/client/stega";
import { PortableText, type PortableTextComponents } from "next-sanity";
import s from "./legal-page.module.css";

// Set-Up-Components/Privacy (desktop 1920 "Information.pdf", mobile 360
// "[MOBILE] Individual Article Page.pdf"). Section numbers are generated
// (01, 02...) from the order in Studio.

type Block = any;

export type LegalPageData = {
  title?: string | null;
  lastUpdated?: string | null;
  intro?: string | null;
  sections?: { _key: string; heading?: string | null; body?: Block[] | null }[] | null;
};

const components: PortableTextComponents = {
  block: {
    normal: ({ children }) => <p className={s.text}>{children}</p>,
    serif: ({ children }) => <p className={s.serif}>{children}</p>,
    h4: ({ children }) => <h3 className={s.subheading}>{children}</h3>,
  },
  list: {
    bullet: ({ children }) => <ul className={s.list}>{children}</ul>,
  },
  listItem: {
    bullet: ({ children }) => <li>{children}</li>,
  },
  marks: {
    link: ({ children, value }) => {
      const href = value?.href ?? "#";
      const external = /^https?:\/\//.test(href);
      return (
        <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
          {children}
        </a>
      );
    },
  },
};

// "July 29, 2026" from Sanity's "2026-07-29" (no timezone shift).
function formatDate(raw: string) {
  const [y, m, d] = stegaClean(raw).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function LegalPage({ page }: { page: LegalPageData }) {
  return (
    <article className={s.page}>
      <header className={s.header}>
        <h1 className={s.title}>{page.title}</h1>
        {page.lastUpdated && (
          <p className={s.updated}>Last updated on {formatDate(page.lastUpdated)}</p>
        )}
      </header>

      {page.intro && <p className={s.intro}>{page.intro}</p>}

      {(page.sections ?? []).map((section, i) => (
        <section key={section._key} className={s.section}>
          <p className={s.number}>{String(i + 1).padStart(2, "0")}</p>
          <div className={s.sectionBody}>
            {section.heading && <h2 className={s.heading}>{section.heading}</h2>}
            {section.body && <PortableText value={section.body} components={components} />}
          </div>
        </section>
      ))}
    </article>
  );
}
