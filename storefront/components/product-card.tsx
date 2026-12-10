import { FadeImage } from "./fade-image";
import { Link } from "next-view-transitions";
import Price from "./price";
import s from "./product-card.module.css";

export type ListedProduct = {
  id: string;
  slug: string;
  /** Studio "Product Name" - when set, the whole caption. */
  name: string | null;
  index: string;
  /** Anchor display name, for the anchor filter. */
  anchor: string | null;
  /** Caption's anchor text (empty when `name` replaces the caption). */
  category: string;
  /** Product Category title, for the category filter. */
  productCategory: string | null;
  title: string;
  price: number | null;
  imageUrl?: string | null;
  imageLqip?: string | null;
  // Hover state: the product's own Studio "Hover Image" (falls back to its
  // anchor's Home Image 1), with the product's "Hover Icon" on top,
  // inverted to white. No icon is shown when that field is empty.
  hoverImageUrl?: string | null;
  hoverLqip?: string | null;
  /** Up to 3 hover icons (Studio "Hover Icons"). */
  hoverIconUrls?: string[];
  // Fallback tonal color, used only when the product has no gallery image
  // yet in Studio and no Shopify featured image either — same palette the
  // Home/Stories placeholders use, so an incomplete product still looks
  // intentional rather than broken.
  color: string;
};

export function ProductCard({ product }: { product: ListedProduct }) {
  return (
    <Link href={`/products/${product.slug}`} className={s.card} data-product-card>
      <div className={s.cover} data-product-card-cover>
        {product.imageUrl ? (
          <FadeImage
            src={product.imageUrl}
            fill
            alt={`Image for product: ${product.title}`}
            style={{ objectFit: "cover" }}
            // Largest a card gets: 2 columns (View 1) on desktop, full
            // width on mobile.
            sizes="(max-width: 768px) 100vw, 50vw"
            lqip={product.imageLqip}
          />
        ) : (
          <div
            className={s.coverFallback}
            style={{ backgroundColor: product.color }}
          />
        )}
        {/* Hover layer: the hover image (if any) plus the hover icons.
            Icons still appear on hover when there's no hover image, over
            the main image. */}
        {(product.hoverImageUrl || (product.hoverIconUrls?.length ?? 0) > 0) && (
          <div className={s.hover} aria-hidden="true">
            {product.hoverImageUrl && (
              <FadeImage
                src={product.hoverImageUrl}
                fill
                alt=""
                style={{ objectFit: "cover" }}
                sizes="(max-width: 768px) 100vw, 50vw"
                lqip={product.hoverLqip}
              />
            )}
            {product.hoverIconUrls?.length === 1 && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={product.hoverIconUrls[0]}
                alt=""
                className={s.hoverIcon}
              />
            )}
            {/* 2 or 3 icons: stacked in the same square the single icon
                fills, spread top to bottom with a gap
                between them, centred. */}
            {(product.hoverIconUrls?.length ?? 0) > 1 && (
              <span
                className={s.hoverIcons}
                style={{ ["--icon-count" as string]: product.hoverIconUrls!.length }}
              >
                {product.hoverIconUrls!.slice(0, 3).map((url, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i} src={url} alt="" />
                ))}
              </span>
            )}
          </div>
        )}
      </div>
      <div className={s.caption}>
        <div className={s.captionLeft}>
          {/* Studio "Product Name" when set, otherwise the same
              "Pressure 001 - Title" shape built from anchor, auto number
              and Shopify title. */}
          <span className={s.title}>
            {product.name ||
              [
                [product.category, product.index].filter(Boolean).join(" "),
                product.title,
              ]
                .filter(Boolean)
                .join(" - ")}
          </span>
        </div>
        {product.price != null && (
          <span className={s.price}>
            <Price amount={String(product.price)} currencyCode="AUD" />
          </span>
        )}
      </div>
    </Link>
  );
}
