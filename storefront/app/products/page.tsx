import { ProductGrid } from "../../components/product-grid";
import { pickRandomTones } from "../../lib/demo-tones";
import type { ListedProduct } from "../../components/product-card";
import { sanityFetch } from "../../data/sanity/";
import {
  ALL_PRODUCTS_QUERY,
  SHOP_PRODUCT_ORDER_QUERY,
  HOME_QUERY,
  PRODUCT_CATEGORIES_QUERY,
} from "../../data/sanity/queries";
import { urlForImage } from "../../sanity/utils";
import { getAnchors, anchorLabel } from "../../lib/anchors";
import { getLiveProductIds, onlyLiveProducts } from "../../data/shopify";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; anchor?: string }>;
}) {
  // ?category=Hair Masks (footer Shop links) / ?anchor=Pressure preselect
  // the shop filters.
  const { category: categoryParam, anchor: anchorParam } = await searchParams;
  const [{ data: allProducts }, { data: home }, { data: productCategories }, anchors, liveIds, { data: productOrder }] =
    await Promise.all([
      sanityFetch({ query: ALL_PRODUCTS_QUERY, stega: false }),
      sanityFetch({ query: HOME_QUERY, stega: false }),
      sanityFetch({ query: PRODUCT_CATEGORIES_QUERY, stega: false }),
      getAnchors(),
      getLiveProductIds(),
      sanityFetch({ query: SHOP_PRODUCT_ORDER_QUERY, stega: false }),
    ]);
  // Only products that exist in the connected Shopify store (hides Sanity
  // leftovers with no Shopify product behind them).
  // Then Studio's Product Order: listed products first, in that order;
  // the rest after, in their existing A to Z order (stable sort).
  const orderIndex = new Map(
    (productOrder ?? []).map((id, i) => [id?.replace(/^drafts\./, ""), i]),
  );
  const rank = (id: string) => orderIndex.get(id) ?? Number.MAX_SAFE_INTEGER;
  const data = onlyLiveProducts(allProducts, liveIds).sort(
    (a, b) => rank(a._id) - rank(b._id),
  );

  // Hover state on each card: its anchor's Home section Image 1 (keyed by
  // the locked upper-case sectionName, e.g. "PRESSURE", which is the same
  // value products store as `category`).
  const anchorImages: Record<string, { url: string; lqip: string | null }> = {};
  for (const section of home?.sections ?? []) {
    const url = urlForImage(section.image1)?.url();
    if (section.sectionName && url)
      anchorImages[section.sectionName] = { url, lqip: section.image1?.lqip ?? null };
  }

  // Fallback tones only cover products with no gallery image in Studio yet
  // and no Shopify featured image either — everything else renders its
  // real photo.
  const tones = pickRandomTones(data.length);

  const products: ListedProduct[] = data.map((product, i) => {
    const anchor = anchorLabel(anchors, product.category);
    const customName = product.productName?.trim();
    return {
      id: product._id,
      slug: product.slug ?? "",
      // Studio "Product Name" replaces the whole caption when set.
      // Otherwise: position within its own anchor (see ALL_PRODUCTS_QUERY),
      // anchor, Shopify title - matching the product page's "Pressure 001".
      name: customName || null,
      index:
        !customName && product.categoryPosition
          ? String(product.categoryPosition).padStart(3, "0")
          : "",
      anchor,
      category: customName ? "" : anchor ?? "",
      productCategory: product.productCategory ?? null,
      title: product.title ?? "Untitled",
      price: product.price,
      imageUrl: product.imageUrl,
      imageLqip: product.imageLqip ?? null,
      ...(() => {
        const own = urlForImage(product.hoverImage)?.url();
        if (own) return { hoverImageUrl: own, hoverLqip: product.hoverImage?.lqip ?? null };
        const fallback = product.category ? anchorImages[product.category] : null;
        return { hoverImageUrl: fallback?.url ?? null, hoverLqip: fallback?.lqip ?? null };
      })(),
      hoverIconUrls: (product.hoverIconUrls ?? []).filter((u): u is string => !!u),
      color: tones[i],
    };
  });

  return (
    <div>
      {products.length === 0 ? (
        <p>No products yet.</p>
      ) : (
        <ProductGrid
          // Remount when the URL's filters change (e.g. a footer link
          // clicked while already on the shop) so they're re-applied.
          key={`${categoryParam ?? ""}|${anchorParam ?? ""}`}
          initialProductCategory={categoryParam ?? null}
          initialAnchor={anchorParam ?? null}
          products={products}
          anchors={anchors.ordered}
          productCategories={(productCategories ?? []).filter(
            (c): c is string => !!c,
          )}
        />
      )}
    </div>
  );
}
