import {
  HIDDEN_PRODUCT_TAG,
  SHOPIFY_GRAPHQL_API_ENDPOINT,
} from "../../shopify/constants";

import {
  Collection,
  Connection,
  Image,
  Product,
  ShopifyCollection,
  ShopifyCollectionOperation,
  ShopifyCollectionProductsOperation,
  ShopifyCollectionsOperation,
  ShopifyProduct,
  ShopifyProductOperation,
  ShopifyProductRecommendationsOperation,
  ShopifyProductsOperation,
} from "../../shopify/types";
import { ensureStartsWith, isShopifyError } from "../../shopify/utils";
import {
  getCollectionProductsQuery,
  getCollectionQuery,
  getCollectionsQuery,
  getProductQuery,
  getProductRecommendationsQuery,
  getProductsQuery,
} from "./queries";

const domain = process.env.SHOPIFY_STORE_DOMAIN
  ? ensureStartsWith(process.env.SHOPIFY_STORE_DOMAIN, "https://")
  : "";
const endpoint = `${domain}${SHOPIFY_GRAPHQL_API_ENDPOINT}`;
const key = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN!;

type ExtractVariables<T> = T extends { variables: object }
  ? T["variables"]
  : never;

export async function shopifyFetch<T>({
  cache = "force-cache",
  headers,
  query,
  tags,
  variables,
}: {
  cache?: RequestCache;
  headers?: HeadersInit;
  query: string;
  tags?: string[];
  variables?: ExtractVariables<T>;
}): Promise<{ status: number; body: T } | never> {
  try {
    const result = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Storefront-Access-Token": key,
        ...headers,
      },
      body: JSON.stringify({
        ...(query && { query }),
        ...(variables && { variables }),
      }),
      cache,
      ...{ next: { tags, revalidate: 60 * 60 * 24 } },
    });

    const body = await result.json();

    if (body.errors) {
      throw body.errors[0];
    }

    return {
      status: result.status,
      body,
    };
  } catch (e) {
    if (isShopifyError(e)) {
      throw {
        cause: e.cause?.toString() || "unknown",
        status: e.status || 500,
        message: e.message,
        query,
      };
    }

    throw {
      error: e,
      query,
    };
  }
}

const removeEdgesAndNodes = <T>(array: Connection<T>): T[] => {
  return array.edges.map((edge) => edge?.node);
};

const reshapeCollection = (
  collection: ShopifyCollection,
): Collection | undefined => {
  if (!collection) {
    return undefined;
  }

  return {
    ...collection,
    path: `/search/${collection.handle}`,
  };
};

const reshapeCollections = (collections: ShopifyCollection[]) => {
  const reshapedCollections = [];

  for (const collection of collections) {
    if (collection) {
      const reshapedCollection = reshapeCollection(collection);

      if (reshapedCollection) {
        reshapedCollections.push(reshapedCollection);
      }
    }
  }

  return reshapedCollections;
};

const reshapeImages = (images: Connection<Image>, productTitle: string) => {
  const flattened = removeEdgesAndNodes(images);

  return flattened.map((image) => {
    const filename = image.url.match(/.*\/(.*)\..*/)?.[1];
    return {
      ...image,
      altText: image.altText ?? `${productTitle} - ${filename}`,
    };
  });
};

const reshapeFeaturedImage = (image: Image | null | undefined, productTitle: string) => {
  // Title/price-only products (the norm here — most imagery lives in Sanity,
  // not Shopify) have no featuredImage at all. Return null (matching the
  // Storefront API's own null) rather than crashing on `image.altText`, so
  // callers can fall back to a placeholder.
  if (!image) {
    return null;
  }
  return {
    ...image,
    altText: image.altText ?? `${productTitle}`,
  };
};

const reshapeProduct = (
  product: ShopifyProduct,
  filterHiddenProducts: boolean = true,
) => {
  if (
    !product ||
    (filterHiddenProducts && product.tags.includes(HIDDEN_PRODUCT_TAG))
  ) {
    return undefined;
  }

  const { images, variants, featuredImage, ...rest } = product;

  return {
    ...rest,
    featuredImage: reshapeFeaturedImage(featuredImage, product.title),
    images: reshapeImages(images, product.title),
    variants: removeEdgesAndNodes(variants),
  };
};

const reshapeProducts = (products: ShopifyProduct[]) => {
  const reshapedProducts = [];

  for (const product of products) {
    if (product) {
      const reshapedProduct = reshapeProduct(product);

      if (reshapedProduct) {
        reshapedProducts.push(reshapedProduct);
      }
    }
  }

  return reshapedProducts;
};

export async function getCollection({
  handle,
  tags,
}: {
  handle: string;
  tags?: string[];
}): Promise<Collection | undefined> {
  const res = await shopifyFetch<ShopifyCollectionOperation>({
    query: getCollectionQuery,
    tags,
    // tags: [TAGS.collections],
    variables: {
      handle,
    },
  });

  return reshapeCollection(res.body.data.collection);
}

export async function getCollectionProducts({
  collection,
  reverse,
  sortKey,
  tags,
}: {
  collection: string;
  reverse?: boolean;
  sortKey?: string;
  tags?: string[];
}): Promise<Product[]> {
  const res = await shopifyFetch<ShopifyCollectionProductsOperation>({
    query: getCollectionProductsQuery,
    // tags: [TAGS.collections, TAGS.products],
    tags,
    variables: {
      handle: collection,
      reverse,
      sortKey: sortKey === "CREATED_AT" ? "CREATED" : sortKey,
    },
  });

  if (!res.body.data.collection) {
    console.log(`No collection found for \`${collection}\``);
    return [];
  }

  return reshapeProducts(
    removeEdgesAndNodes(res.body.data.collection.products),
  );
}

export async function getCollections({
  tags,
}: {
  tags?: string[];
}): Promise<Collection[]> {
  const res = await shopifyFetch<ShopifyCollectionsOperation>({
    query: getCollectionsQuery,
    tags,
  });
  const shopifyCollections = removeEdgesAndNodes(res.body?.data?.collections);
  const collections = [
    {
      handle: "",
      title: "All",
      description: "All products",
      seo: {
        title: "All",
        description: "All products",
      },
      path: "/search",
      updatedAt: new Date().toISOString(),
    },
    // Filter out the `hidden` collections.
    // Collections that start with `hidden-*` need to be hidden on the search page.
    ...reshapeCollections(shopifyCollections).filter(
      (collection) => !collection.handle.startsWith("hidden"),
    ),
  ];

  return collections;
}

export async function getProduct({
  handle,
  tags,
}: {
  handle: string;
  tags?: string[];
}): Promise<Product | undefined> {
  const res = await shopifyFetch<ShopifyProductOperation>({
    query: getProductQuery,
    tags,
    variables: {
      handle,
    },
  });

  return reshapeProduct(res.body.data.product, false);
}

export async function getProductRecommendations({
  productId,
  tags,
}: {
  productId: string;
  tags?: string[];
}): Promise<Product[]> {
  const res = await shopifyFetch<ShopifyProductRecommendationsOperation>({
    query: getProductRecommendationsQuery,
    tags,
    variables: {
      productId,
    },
  });

  return reshapeProducts(res.body.data.productRecommendations);
}

export async function getProducts({
  query,
  reverse,
  sortKey,
  tags = [],
}: {
  query?: string;
  reverse?: boolean;
  sortKey?: string;
  tags?: string[];
}): Promise<Product[]> {
  const res = await shopifyFetch<ShopifyProductsOperation>({
    query: getProductsQuery,
    tags,
    variables: {
      query,
      reverse,
      sortKey,
    },
  });

  return reshapeProducts(removeEdgesAndNodes(res.body.data.products));
}

// Shopify product IDs (gid://shopify/Product/...) that actually exist in
// the connected store and are published to the Headless channel. Used to
// hide Sanity product documents with no product behind them in Shopify
// (e.g. leftovers from the old dev store), so they never show in the shop
// or the sitemap. Returns null if Shopify can't be reached, in which case
// callers show everything rather than an empty shop.
export async function getLiveProductIds(): Promise<Set<string> | null> {
  try {
    const ids = new Set<string>();
    let after: string | null = null;
    for (let page = 0; page < 20; page++) {
      // Own fetch (not shopifyFetch) so this list refreshes every minute
      // rather than daily: a product added in Shopify shows up quickly.
      const response: Response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Storefront-Access-Token": key,
        },
        body: JSON.stringify({
          query: `query LiveProductIds($after: String) {
            products(first: 250, after: $after) {
              nodes { id }
              pageInfo { hasNextPage endCursor }
            }
          }`,
          variables: { after },
        }),
        next: { revalidate: 60 },
      });
      const json: {
        errors?: unknown;
        data?: {
          products?: {
            nodes: { id: string }[];
            pageInfo: { hasNextPage: boolean; endCursor: string | null };
          };
        };
      } = await response.json();
      if (!response.ok || json.errors || !json.data?.products) return null;
      const { nodes, pageInfo } = json.data.products;
      nodes.forEach((n) => ids.add(n.id));
      if (!pageInfo.hasNextPage) break;
      after = pageInfo.endCursor;
    }
    return ids;
  } catch {
    return null;
  }
}

/** Keeps only items whose Shopify product is live (see getLiveProductIds). */
export function onlyLiveProducts<T extends { gid?: string | null }>(
  items: T[],
  liveIds: Set<string> | null,
): T[] {
  if (!liveIds) return items;
  return items.filter((item) => !!item.gid && liveIds.has(item.gid));
}
