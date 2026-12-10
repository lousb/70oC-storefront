import { PageBuilder } from "../../components/page-builder";

import type { Metadata } from "next";
import Head from "next/head";
import { notFound } from "next/navigation";
import { sanityFetch } from "../../data/sanity";
import {
  ALL_LEGAL_PAGE_SLUGS,
  ALL_PAGES_SLUGS,
  LEGAL_PAGE_QUERY,
  PAGE_QUERY,
} from "../../data/sanity/queries";
import { LegalPage } from "../../components/legal-page";

type Props = {
  params: Promise<{ slug: string }>;
};

/**
 * Generate the static params for the page.
 * Learn more: https://nextjs.org/docs/app/api-reference/functions/generate-static-params
 */
export async function generateStaticParams() {
  const [{ data }, { data: legal }] = await Promise.all([
    sanityFetch({
      query: ALL_PAGES_SLUGS,
      // // Use the published perspective in generateStaticParams
      perspective: "published",
      stega: false,
    }),
    sanityFetch({ query: ALL_LEGAL_PAGE_SLUGS, perspective: "published", stega: false }),
  ]);
  return [...(data ?? []), ...(legal ?? [])];
}

/**
 * Generate metadata for the page.
 * Learn more: https://nextjs.org/docs/app/api-reference/functions/generate-metadata#generatemetadata-function
 */
export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  // Legal pages win over an old page-builder page with the same slug.
  const { data: legal } = await sanityFetch({ query: LEGAL_PAGE_QUERY, params, stega: false });
  if (legal?._id) {
    return {
      title: legal.title,
      description: legal.pageSeo?.description,
    } satisfies Metadata;
  }
  const { data: page } = await sanityFetch({
    query: PAGE_QUERY,
    params,
    // Metadata should never contain stega
    stega: false,
  });

  return {
    title: page?.name,
    description: page?.pageSeo?.description,
  } satisfies Metadata;
}

export default async function Page(props: Props) {
  const params = await props.params;

  // Legal pages (Privacy Policy etc) first, so an old page-builder page
  // with the same slug can't shadow them.
  const { data: legal } = await sanityFetch({ query: LEGAL_PAGE_QUERY, params });
  if (legal?._id) return <LegalPage page={legal} />;

  const { data: page } = await sanityFetch({ query: PAGE_QUERY, params });

  if (!page?._id) {
    return notFound();
  }

  return (
    <>
      <Head>
        <title>{page.name}</title>
      </Head>
      <PageBuilder page={page} />
    </>
  );
}
