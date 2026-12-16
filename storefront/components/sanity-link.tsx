import { Link } from 'next-view-transitions'
import { LinkFieldsType } from "../data/sanity/queries";

export default function SanityLink({
  children,
  link,
}: {
  children: React.ReactNode;
  link: LinkFieldsType;
}) {
  return (
    <>
      {link.linkType === "email" || link.url?.startsWith("mailto:") || link.url?.startsWith("tel:") ? (
        // Email / phone: plain link, no new tab, no external arrow.
        <a href={link.url || "#"}>{children}</a>
      ) : link.linkType === "href" ? (
        <a
          href={link?.url || "#"}
          target={link.openInNewTab ? "_blank" : "_self"}
        >
          {children}
          {" ↗"}
        </a>
      ) : (
        <Link
          href={link?.url || "#"}
          target={link.openInNewTab ? "_blank" : "_self"}
        >
          {children}
        </Link>
      )}
    </>
  );
}
