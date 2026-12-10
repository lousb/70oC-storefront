/**
 * Applies the content side of the Dec 2026 final feedback in one go.
 *
 * Run from /studio:
 *   npx sanity exec scripts/apply-final-feedback.ts --with-user-token
 *
 * Safe to re-run.
 *
 * Anchors: creates one Anchor document per symbol (name +
 * artwork, uploaded from storefront/public/icons/02Icons) if it doesn't
 * exist yet. Rename them or swap in lighter artwork under Anchors
 * in Studio afterwards; re-running never overwrites those edits.
 *
 * Home anchors (published + draft): each anchor that has no Icon picked
 * yet gets its name and Anchor per the updated symbol boards
 * (8 Dec 2026). Anchors already pointing at an icon are left alone, so
 * Studio changes stick. Section IDs never change, so products and
 * stories keep their tags. Momentum is renamed Movement.
 *
 * Then for each of the 4 products (matched by Shopify handle),
 * on the published document and any open draft:
 * 1. Product Name: the full free-text name from the feedback doc.
 * 2. Anchor Category: the Home anchor whose name matches the name's
 *    first word (Pressure / Balance / Bloom). The Discovery Kit spans
 *    three anchors, so its anchor is cleared.
 * 3. Product Category: "Hair Masks" or "Discovery Kits" (created here,
 *    rename them in Studio under Product Categories if needed).
 * 4. Hover Icon: if none is picked yet, links the same Anchor Icon
 *    document as the product's anchor, so the shop hover and the product
 *    page's centre icon follow any artwork change under Anchors.
 *    The Discovery Kit gets none, per the feedback (pick one in Studio if
 *    wanted). Any old direct hover upload is cleared.
 *
 * Legal Pages: creates Privacy Policy, Stockists, Shipping and Returns and
 * Terms & Conditions (/privacy-policy, /stockists, /shipping-and-returns,
 * /terms-and-conditions) with placeholder content in the
 * Set-Up-Components/Privacy layout, if they don't exist yet, and points
 * the footer's four Information links at them (unless a link already
 * points at a Legal Page).
 *
 * Footer Shop links: creates the shop's Product Categories from the
 * footer design (Hair Masks, Incense, Candles, Soap, Homewares,
 * Accessories) and links each to the shop filtered by it, if the footer
 * has no category links yet. Edit the copy in Studio under Legal Pages.
 *
 * Splash gallery: if Site Settings > Entrance Splash Gallery is empty,
 * fills it with the Home sections' photos (Image 1 / Image 3), so the
 * Enter Site cursor trail has something to show. Swap them in Studio.
 *
 * Not covered (needs artwork from 70oC): custom Hover Images, mobile
 * slide images.
 */
import { createReadStream, existsSync } from "node:fs";
import { resolve } from "node:path";
import { getCliClient } from "sanity/cli";

const client = getCliClient({ apiVersion: "2025-03-01" });

// Section ID -> display name + artwork file in
// storefront/public/icons/02Icons. The file names are the original
// artwork names, not the anchor they now belong to.
const ANCHORS: Record<string, { name: string; icon: string }> = {
  PRESSURE: { name: "Pressure", icon: "BLOOM" }, // cross
  FLOW: { name: "Flow", icon: "MOMENTUM" }, // five-lobed star
  MOMENTUM: { name: "Movement", icon: "BALANCE" }, // star in a circle
  REPETITION: { name: "Repetition", icon: "REPETITION" }, // circle with sun
  BALANCE: { name: "Balance", icon: "PRESSURE" }, // scalloped circle
  BLOOM: { name: "Bloom", icon: "FLOW" }, // ring of circles
};

const CATEGORIES = [
  { _id: "productCategory-hair-masks", title: "Hair Masks", order: 1 },
  { _id: "productCategory-discovery-kits", title: "Discovery Kits", order: 2 },
  { _id: "productCategory-incense", title: "Incense", order: 3 },
  { _id: "productCategory-candles", title: "Candles", order: 4 },
  { _id: "productCategory-soap", title: "Soap", order: 5 },
  { _id: "productCategory-homewares", title: "Homewares", order: 6 },
  { _id: "productCategory-accessories", title: "Accessories", order: 7 },
];

// Footer "Shop" column, in the footer design's order.
const FOOTER_SHOP_CATEGORIES = [
  "productCategory-hair-masks",
  "productCategory-incense",
  "productCategory-candles",
  "productCategory-soap",
  "productCategory-homewares",
  "productCategory-accessories",
];

async function linkFooterShop() {
  const settings = await client.fetch<{ _id: string; hasCategoryLinks: boolean }[]>(
    `*[_type == "settings"]{_id, "hasCategoryLinks": count(footer.shopLinks[linkType == "productCategory"]) > 0}`,
    {},
    { perspective: "raw" },
  );
  const targets = settings.filter((d) => !d.hasCategoryLinks);
  if (!targets.length) {
    console.log(settings.length ? "· Footer Shop links already set, left as is" : "! Site Settings not found");
    return;
  }
  const tx = client.transaction();
  for (const doc of targets) {
    tx.patch(doc._id, (p) =>
      p.setIfMissing({ footer: {} }).set({
        "footer.shopLinks": FOOTER_SHOP_CATEGORIES.map((ref) => ({
          _type: "link",
          _key: key(),
          linkType: "productCategory",
          productCategory: { _type: "reference", _ref: ref, _weak: true },
          openInNewTab: false,
        })),
      }),
    );
  }
  await tx.commit();
  console.log("✓ Footer Shop links -> shop filtered by Hair Masks, Incense, Candles, Soap, Homewares, Accessories");
}

const PRODUCTS: {
  slug: string;
  name: string;
  anchor: string | null;
  category: string;
}[] = [
  {
    slug: "demo-product",
    name: "Pressure 001 - Sauna Hair Mask (10 Pack)",
    anchor: "Pressure",
    category: "productCategory-hair-masks",
  },
  {
    slug: "sauna-hair-mask-11-pack",
    name: "Balance 001 - Sauna Hair Mask (10 Pack)",
    anchor: "Balance",
    category: "productCategory-hair-masks",
  },
  {
    slug: "sauna-hair-mask-12-pack",
    name: "Bloom 001 - Sauna Hair Mask (10 Pack)",
    anchor: "Bloom",
    category: "productCategory-hair-masks",
  },
  {
    slug: "sauna-hair-mask-13-pack",
    name: "Discovery Kit - Sauna Hair Mask (6 Pack)",
    anchor: null,
    category: "productCategory-discovery-kits",
  },
];

type Section = {
  sectionName?: string;
  anchorName?: string;
  icon?: string;
  iconDoc?: string;
};

const titleCase = (v: string) => v.charAt(0) + v.slice(1).toLowerCase();

const ICON_DIR = resolve(process.cwd(), "../storefront/public/icons/02Icons");
const iconDocId = (sectionId: string) => `anchorIcon-${sectionId.toLowerCase()}`;

async function createAnchorIcons() {
  const existing = new Set(
    await client.fetch<string[]>(`*[_type == "anchorIcon"]._id`, {}, { perspective: "raw" }),
  );
  for (const [sectionId, anchor] of Object.entries(ANCHORS)) {
    const _id = iconDocId(sectionId);
    if (existing.has(_id)) {
      console.log(`· Anchor "${anchor.name}" already exists, left as is`);
      continue;
    }
    const file = resolve(ICON_DIR, `${anchor.icon.toLowerCase()}.png`);
    if (!existsSync(file)) {
      console.log(`✗ Anchor "${anchor.name}": ${file} not found`);
      continue;
    }
    const asset = await client.assets.upload("image", createReadStream(file), {
      filename: `${anchor.icon.toLowerCase()}.png`,
    });
    await client.createIfNotExists({
      _id,
      _type: "anchorIcon",
      name: anchor.name,
      image: { _type: "image", asset: { _type: "reference", _ref: asset._id } },
    });
    console.log(`✓ Anchor "${anchor.name}" created (${anchor.icon.toLowerCase()}.png)`);
  }
}

async function updateAnchors() {
  const homes = await client.fetch<
    {
      _id: string;
      sections: { _key: string; sectionName?: string; hasIcon: boolean }[] | null;
    }[]
  >(
    `*[_id in ["home", "drafts.home"]]{_id, sections[]{_key, sectionName, "hasIcon": defined(anchorIcon._ref)}}`,
    {},
    { perspective: "raw" },
  );
  if (!homes.length) {
    console.log("✗ Home: no Home document found");
    return;
  }
  const tx = client.transaction();
  let changed = 0;
  for (const home of homes) {
    tx.patch(home._id, (p) => {
      let patch = p;
      for (const section of home.sections ?? []) {
        const anchor = section.sectionName ? ANCHORS[section.sectionName] : null;
        if (!anchor || section.hasIcon) continue;
        const path = `sections[_key=="${section._key}"]`;
        patch = patch
          .set({
            [`${path}.anchorName`]: anchor.name,
            [`${path}.anchorIcon`]: {
              _type: "reference",
              _ref: iconDocId(section.sectionName!),
            },
          })
          .unset([`${path}.iconUpload`]);
        changed++;
      }
      return patch;
    });
  }
  await tx.commit();
  console.log(
    changed
      ? `✓ Home anchors linked to their Anchors (${homes.map((h) => h._id).join(", ")})`
      : "· Home anchors already have icons, left as is",
  );
}

// ---- Privacy Policy (placeholder copy from the Set-Up-Components design) ----
let keyCount = 0;
const key = () => `k${(keyCount++).toString(36)}${Date.now().toString(36).slice(-4)}`;
const block = (text: string, style = "normal") => ({
  _type: "block",
  _key: key(),
  style,
  markDefs: [],
  children: [{ _type: "span", _key: key(), text, marks: [] }],
});
const bullet = (text: string) => ({ ...block(text), listItem: "bullet", level: 1 });
const LOREM =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Ut sapien libero, mollis non quam vel, pharetra sagittis diam. Ut iaculis felis a massa congue pretium. Phasellus facilisis, leo a scelerisque ornare, justo nisi tempor nibh, non venenatis libero risus vel velit.";

const PRIVACY_SECTIONS = [
  {
    heading: "Data We Collect",
    body: [
      block("Information You Provide Directly", "h4"),
      bullet("Name, email address, shipping/billing address, and payment details when making a purchase."),
      bullet("Email address and preferences when subscribing to newsletters."),
      bullet("Information submitted through customer service inquiries."),
      block("Information Collected Automatically", "h4"),
      bullet("Cookies and similar technologies (browser type, IP address, device identifiers, pages visited, time spent)."),
      bullet("Analytics data (e.g., Google Analytics, Google Tag Manager, YouTube, Vimeo)."),
      block("Information From Third Parties", "h4"),
      bullet("Payment providers, shipping carriers, and marketing/email service providers may share relevant information to fulfil transactions or provide services."),
    ],
  },
  {
    heading: "Legal Bases for Processing",
    body: [
      block("We process your personal data on the following grounds:", "serif"),
      bullet("Consent – for marketing emails, newsletters, and non-essential cookies."),
      bullet("Contract – to process and deliver orders you purchase."),
      bullet("Legitimate Interests – to improve our Website, personalise your experience, prevent fraud, and secure our systems."),
      bullet("Legal Obligations – to comply with tax, accounting, and other legal requirements."),
    ],
  },
  {
    heading: "How We Use Your Data",
    body: [
      block("We use your personal data to:", "serif"),
      bullet("Fulfil and deliver your orders."),
      bullet("Communicate with you about orders, customer service inquiries, and updates."),
      bullet("Provide newsletters and marketing communications (if you have consented)."),
      bullet("Improve our Website functionality, performance, and security."),
      bullet("Comply with legal and regulatory requirements."),
    ],
  },
  {
    heading: "Data Retention",
    body: [
      block("We retain personal data only for as long as necessary for the purposes described:", "serif"),
      bullet("Order data: up to 7 years (for tax and accounting compliance)."),
      bullet("Newsletter/marketing data: until you unsubscribe or remain inactive for 3 years."),
      bullet("Customer service communications: up to 3 years."),
      bullet("Cookie/analytics data: per cookie expiration (see our Cookie Policy)."),
      bullet("In all cases, data is retained only as long as necessary to fulfil the purposes for which it was collected and to comply with applicable legal obligations."),
    ],
  },
  { heading: "Sharing Your Data", body: [block(LOREM)] },
  { heading: "Your Rights", body: [block(LOREM)] },
  { heading: "Contact Us", body: [block(LOREM)] },
];

const STOCKIST_SECTIONS = [
  {
    heading: "Sydney",
    body: [
      block("Stockist Name", "h4"),
      bullet("123 Example Street, Surry Hills NSW 2010"),
      bullet("Monday to Saturday, 10am to 6pm"),
      block("Stockist Name", "h4"),
      bullet("45 Sample Lane, Paddington NSW 2021"),
      bullet("Tuesday to Sunday, 10am to 5pm"),
    ],
  },
  {
    heading: "Melbourne",
    body: [
      block("Stockist Name", "h4"),
      bullet("78 Placeholder Road, Fitzroy VIC 3065"),
      bullet("Monday to Sunday, 10am to 6pm"),
    ],
  },
  {
    heading: "Online",
    body: [
      block("Stockist Name", "h4"),
      bullet("stockist-example.com"),
    ],
  },
  {
    heading: "Become a Stockist",
    body: [
      block("For wholesale enquiries, contact us with a little about your store:", "serif"),
      bullet("Store name and location."),
      bullet("Website or social links."),
      bullet("The 70oC products you're interested in."),
    ],
  },
];

const SHIPPING_SECTIONS = [
  {
    heading: "Processing Times",
    body: [
      block("Orders are prepared and dispatched within:", "serif"),
      bullet("1 to 2 business days for in-stock items."),
      bullet("Longer during sale periods and public holidays."),
    ],
  },
  {
    heading: "Domestic Shipping",
    body: [
      block("Standard", "h4"),
      bullet("3 to 7 business days, calculated at checkout."),
      block("Express", "h4"),
      bullet("1 to 3 business days, calculated at checkout."),
    ],
  },
  {
    heading: "International Shipping",
    body: [
      block("We ship to selected countries. Delivery times and costs are shown at checkout.", "serif"),
      bullet("Duties and taxes may apply on arrival and are the customer's responsibility."),
    ],
  },
  {
    heading: "Returns",
    body: [
      block("We accept returns within 30 days of delivery for:", "serif"),
      bullet("Unopened, unused products in their original packaging."),
      bullet("Items that arrive damaged or faulty."),
      block(LOREM),
    ],
  },
  {
    heading: "Refunds",
    body: [block(LOREM)],
  },
];

const TERMS_SECTIONS = [
  { heading: "Introduction", body: [block(LOREM)] },
  {
    heading: "Use of the Website",
    body: [
      block("By using this Website you agree to:", "serif"),
      bullet("Use it for lawful purposes only."),
      bullet("Not interfere with its security or functionality."),
      bullet("Provide accurate information when placing an order."),
    ],
  },
  {
    heading: "Orders and Payment",
    body: [
      block("Orders", "h4"),
      bullet("All orders are subject to availability and acceptance."),
      bullet("Prices are in AUD and include GST unless stated otherwise."),
      block("Payment", "h4"),
      bullet("Payment is taken at checkout through our secure payment providers."),
    ],
  },
  { heading: "Intellectual Property", body: [block(LOREM)] },
  { heading: "Limitation of Liability", body: [block(LOREM)] },
  { heading: "Governing Law", body: [block(LOREM)] },
];

// Bodies are one plain ABC Rom paragraph of lorem each (no bullets or
// sub-headings), as in the desktop design. Section headings stay.
const LOREM_BODY =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Ut sapien libero, mollis non quam vel, pharetra sagittis diam. Ut iaculis felis a massa congue pretium. Phasellus facilisis, leo a scelerisque ornare, justo nisi tempor nibh, non venenatis libero risus vel velit. Nullam volutpat ligula vel tortor rutrum, porttitor imperdiet felis pellentesque. Donec euismod magna nec velit dignissim elementum. Suspendisse consectetur ligula vitae dui tincidunt gravida. Phasellus non feugiat magna. Pellentesque habitant morbi tristique senectus et netus et malesuada fames ac turpis egestas. Nunc iaculis est eget felis facilisis, non tincidunt ante bibendum. Pellentesque tristique dui ac urna tincidunt, et consequat lacus accumsan. Vestibulum pretium tristique felis, a dictum sapien aliquam et. Aliquam erat volutpat. Proin vulputate pharetra felis, non rutrum velit pellentesque sed. Vivamus maximus volutpat scelerisque.";
const plain = (sections: { heading: string }[]) =>
  sections.map((section) => ({ heading: section.heading, body: [block(LOREM_BODY)] }));

const LEGAL_PAGES: {
  id: string;
  title: string;
  slug: string;
  footerKey: "privacyPolicy" | "stockists" | "shippingAndReturns" | "termsAndConditions";
  intro: string;
  sections: { heading: string; body: unknown[] }[];
}[] = [
  {
    id: "legalPage-privacy-policy",
    title: "Privacy Policy",
    slug: "privacy-policy",
    footerKey: "privacyPolicy",
    intro:
      "We are committed to protecting your personal data and respecting your privacy. This Privacy Policy explains how we collect, use, store, and share your personal data in compliance with the EU General Data Protection Regulation (GDPR).",
    sections: plain(PRIVACY_SECTIONS),
  },
  {
    id: "legalPage-stockists",
    title: "Stockists",
    slug: "stockists",
    footerKey: "stockists",
    intro:
      "70oC is available through a small number of stores we admire, chosen for their care in how products are presented and experienced.",
    sections: plain(STOCKIST_SECTIONS),
  },
  {
    id: "legalPage-shipping-and-returns",
    title: "Shipping and Returns",
    slug: "shipping-and-returns",
    footerKey: "shippingAndReturns",
    intro:
      "Every order is packed by hand. Below is how we ship, how long it takes, and what to do if something isn't right.",
    sections: plain(SHIPPING_SECTIONS),
  },
  {
    id: "legalPage-terms-and-conditions",
    title: "Terms & Conditions",
    slug: "terms-and-conditions",
    footerKey: "termsAndConditions",
    intro:
      "These Terms & Conditions govern your use of this Website and any purchase you make from 70oC. Please read them carefully before placing an order.",
    sections: plain(TERMS_SECTIONS),
  },
];

async function createLegalPages() {
  for (const page of LEGAL_PAGES) {
    const exists = await client.fetch<boolean>(
      `defined(*[_id in [$id, "drafts." + $id]][0]._id)`,
      { id: page.id },
    );
    if (exists) {
      // Earlier placeholder bodies had bullets / sub-headings / serif
      // lines: swap those for the plain lorem paragraph. A page whose
      // bodies are already plain text (e.g. real copy) is left alone.
      const docs = await client.fetch<{ _id: string; formatted: boolean }[]>(
        `*[_id in [$id, "drafts." + $id]]{_id, "formatted": count(sections[].body[defined(listItem) || style != "normal"]) > 0}`,
        { id: page.id },
        { perspective: "raw" },
      );
      const toFix = docs.filter((d) => d.formatted);
      if (!toFix.length) {
        console.log(`· ${page.title} page already exists, left as is`);
        continue;
      }
      const tx = client.transaction();
      for (const d of toFix) {
        const current = await client.getDocument<{
          sections?: { _key: string; heading?: string }[];
        }>(d._id);
        tx.patch(d._id, (p) =>
          p.set({
            sections: (current?.sections ?? []).map((section) => ({
              ...section,
              body: [block(LOREM_BODY)],
            })),
          }),
        );
      }
      await tx.commit();
      console.log(`✓ ${page.title}: bodies set to plain lorem (no bullets or sub-headings)`);
      continue;
    }
    await client.createIfNotExists({
      _id: page.id,
      _type: "legalPage",
      title: page.title,
      slug: { _type: "slug", current: page.slug },
      lastUpdated: "2026-07-29",
      intro: page.intro,
      sections: page.sections.map((section) => ({
        _type: "legalSection",
        _key: key(),
        ...section,
      })),
    });
    console.log(`✓ ${page.title} page created at /${page.slug} (placeholder copy)`);
  }

  // Footer Information links (Site Settings, plus its draft if open).
  // A link that already points at a page is left alone.
  const settings = await client.fetch<
    { _id: string; links: Record<string, { refType?: string } | null> | null }[]
  >(
    `*[_type == "settings"]{_id, "links": footer.infoLinks{
      "stockists": stockists{"refType": page->_type},
      "shippingAndReturns": shippingAndReturns{"refType": page->_type},
      "termsAndConditions": termsAndConditions{"refType": page->_type},
      "privacyPolicy": privacyPolicy{"refType": page->_type}
    }}`,
    {},
    { perspective: "raw" },
  );
  if (!settings.length) {
    console.log("! Site Settings not found, footer links not set");
    return;
  }
  const tx = client.transaction();
  const changed = new Set<string>();
  for (const doc of settings) {
    const toSet: Record<string, unknown> = {};
    for (const page of LEGAL_PAGES) {
      // Already pointing at a Legal Page: leave it. Anything else (empty,
      // a URL, or an old page-builder Page) is re-pointed.
      if (doc.links?.[page.footerKey]?.refType === "legalPage") continue;
      toSet[`footer.infoLinks.${page.footerKey}`] = {
        _type: "link",
        linkType: "page",
        page: { _type: "reference", _ref: page.id, _weak: true },
        label: page.title,
        openInNewTab: false,
      };
      changed.add(page.title);
    }
    if (Object.keys(toSet).length) {
      tx.patch(doc._id, (p) =>
        p.setIfMissing({ footer: {} }).setIfMissing({ "footer.infoLinks": {} }).set(toSet),
      );
    }
  }
  if (changed.size) {
    await tx.commit();
    console.log(`✓ Footer links -> ${[...changed].join(", ")}`);
  } else {
    console.log("· Footer Information links already point at Legal Pages, left as is");
  }
}

// Prints every Site Settings document (published + drafts) and what its
// footer links resolve to, i.e. exactly what the site reads.
async function reportFooter() {
  const docs = await client.fetch<
    { _id: string; info: Record<string, string | null> | null; shop: (string | null)[] | null }[]
  >(
    `*[_type == "settings"]{
      _id,
      "info": footer.infoLinks{
        "stockists": stockists.page->slug.current,
        "shippingAndReturns": shippingAndReturns.page->slug.current,
        "termsAndConditions": termsAndConditions.page->slug.current,
        "privacyPolicy": privacyPolicy.page->slug.current
      },
      "shop": footer.shopLinks[].productCategory->title
    }`,
    {},
    { perspective: "raw" },
  );
  if (!docs.length) console.log("! No Site Settings document found");
  for (const d of docs) {
    const draft = d._id.startsWith("drafts.") ? " (unpublished draft)" : "";
    console.log(`  Site Settings ${d._id}${draft}`);
    console.log(`    Information: ${JSON.stringify(d.info ?? {})}`);
    console.log(`    Shop: ${JSON.stringify(d.shop ?? [])}`);
  }
}

async function seedSplashGallery() {
  const sections = await client.fetch<{ a?: string; b?: string }[] | null>(
    `coalesce(*[_id == "home"][0], *[_id == "drafts.home"][0]).sections[]{"a": image1.asset._ref, "b": image3.asset._ref}`,
    {},
    { perspective: "raw" },
  );
  const images = [
    ...new Set((sections ?? []).flatMap((sec) => [sec.a, sec.b]).filter((r): r is string => !!r)),
  ];
  const settings = await client.fetch<{ _id: string; count: number }[]>(
    `*[_type == "settings"]{_id, "count": count(splashGallery)}`,
    {},
    { perspective: "raw" },
  );
  const targets = settings.filter((d) => !d.count);
  if (!targets.length) {
    console.log(settings.length ? "· Splash gallery already has images, left as is" : "! Site Settings not found");
    return;
  }
  if (!images.length) {
    console.log("! Splash gallery: no Home section photos to use yet, add images in Studio");
    return;
  }
  const tx = client.transaction();
  for (const doc of targets) {
    tx.patch(doc._id, (p) =>
      p.set({
        splashGallery: images.map((ref) => ({
          _type: "image",
          _key: key(),
          asset: { _type: "reference", _ref: ref },
        })),
      }),
    );
  }
  await tx.commit();
  console.log(`✓ Splash gallery filled with ${images.length} Home section photos`);
}

async function run() {
  await createLegalPages();
  await seedSplashGallery();
  await createAnchorIcons();
  await updateAnchors();

  // Product Categories
  const tx = client.transaction();
  for (const c of CATEGORIES) tx.createIfNotExists({ _type: "productCategory", ...c });
  await tx.commit();
  console.log(`✓ Product Categories: ${CATEGORIES.map((c) => c.title).join(", ")}`);
  await linkFooterShop();

  // Anchors as editors see them (draft Home if there is one).
  const sections =
    (await client.fetch<Section[] | null>(
      `coalesce(*[_id == "drafts.home"][0], *[_id == "home"][0]).sections[]{
        sectionName, anchorName, icon, "iconDoc": anchorIcon._ref
      }`,
      {},
      { perspective: "raw" },
    )) ?? [];
  const label = (s: Section) => s.anchorName?.trim() || titleCase(s.sectionName ?? "");

  const docs = await client.fetch<
    { _id: string; slug: string; hasIcons: boolean; legacyIcon: string | null }[]
  >(
    `*[_type == "product" && store.slug.current in $slugs]{
      _id, "slug": store.slug.current,
      "hasIcons": count(anchorIcons) > 0,
      "legacyIcon": anchorIcon._ref
    }`,
    { slugs: PRODUCTS.map((p) => p.slug) },
    { perspective: "raw" },
  );

  for (const product of PRODUCTS) {
    const targets = docs.filter((d) => d.slug === product.slug);
    if (!targets.length) {
      console.log(`✗ ${product.slug}: product not found`);
      continue;
    }

    const section = product.anchor
      ? sections.find((s) => label(s).toLowerCase() === product.anchor!.toLowerCase())
      : null;
    if (product.anchor && !section) {
      console.log(`! ${product.slug}: no Home anchor named "${product.anchor}", anchor left as is`);
    }
    const iconDoc = section?.iconDoc ?? null;

    const ptx = client.transaction();
    for (const doc of targets) {
      ptx.patch(doc._id, (p) => {
        let patch = p.set({
          productName: product.name,
          productCategory: { _type: "reference", _ref: product.category },
        });
        if (section?.sectionName) patch = patch.set({ category: section.sectionName });
        if (!product.anchor) patch = patch.unset(["category"]);
        patch = patch.unset(["hoverIcon"]);
        // Hover Icons (up to 3): if empty, carry over the old single
        // pick, or else use the anchor's icon.
        if (!doc.hasIcons) {
          const ref = doc.legacyIcon ?? iconDoc;
          if (ref) {
            patch = patch.set({
              anchorIcons: [{ _type: "reference", _key: key(), _ref: ref }],
            });
          }
        }
        return patch;
      });
    }
    await ptx.commit();

    const bits = [
      product.name,
      product.anchor ? (section ? `anchor ${label(section)}` : "anchor unchanged") : "no anchor",
      CATEGORIES.find((c) => c._id === product.category)!.title,
      iconDoc ? "hover icon = anchor's Anchor (unless already picked)" : "no hover icon",
    ];
    console.log(`✓ ${product.slug}: ${bits.join(" | ")}  (${targets.map((t) => t._id).join(", ")})`);
  }
}

run()
  .then(reportFooter)
  .catch((err) => {
  console.error(err);
  process.exit(1);
});
