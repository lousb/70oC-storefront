import type { MetadataRoute } from "next";

import { sanityFetch } from "../data/sanity";
import { SETTINGS_QUERY } from "../data/sanity/queries";

// /robots.txt. The site address comes from Site Settings, same as the sitemap.
export default async function robots(): Promise<MetadataRoute.Robots> {
  const { data: settings } = await sanityFetch({ query: SETTINGS_QUERY, stega: false });
  const baseUrl = settings?.metadataBase?.replace(/\/$/, "");

  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/studio", "/lab/"] },
    ...(baseUrl ? { sitemap: `${baseUrl}/sitemap.xml` } : {}),
  };
}
