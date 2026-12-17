import { defineQuery } from "next-sanity";

const pageSeoFields = /* groq */ `
  _type,
  "title": coalesce(title, ^.name),
  description,
  ogImage
`;

const pageBuilderFields = /* groq */ `
  _key,
  _type,
  "cover": cover[] {
    _type,
    "picture": select(_type == "picture" => {
      asset,
      crop,
      hotspot,
      alt,
      "lqip": asset->metadata.lqip,
    }),
    "color": select(_type == "color" => hex)
  },
  content,
  "textColor": coalesce(textColor.hex, 'black'),
  "columns": columns[] {
    _key,
    _type,
    "columnSpan": select(_type == "imageBlock" => coalesce(columnSpan, 1), 1),
    // productBlock (only live products: Shopify drafts / deleted render nothing)
    "product": select(_type == "productBlock" && product->store.status == "active" && product->store.isDeleted != true => product-> {
      "title": store.title,
      "slug": store.slug.current,
      "price": store.priceRange.minVariantPrice,
      "imageUrl": coalesce(gallery[0].media.image.asset->url, store.previewImageUrl),
      "hoverMedia": gallery[featuredHover == true][0].media {
        mediaType,
        "imageUrl": select(mediaType == "image" => image.asset->url),
        "playbackId": select(mediaType == "video" => video.asset->playbackId),
      },
    }),
    // imageBlock
   "items": select(_type == "imageBlock" => items[] {
      mediaType,
      "image": select(mediaType == "image" => {
        "_type": "image",
        "asset": image.asset,
        "crop": image.crop,
        "hotspot": image.hotspot,
        "alt": image.alt,
        "lqip": image.asset->metadata.lqip,
      }),
      "video": select(mediaType == "video" => {
        "playbackId": video.asset->playbackId,
        "aspectRatio": video.asset->data.aspect_ratio,
      }),
    }),
    "title": select(_type == "imageBlock" => title),
    "description": select(_type == "imageBlock" => description),
  }
`;

const linkFields = /* groq */ `
  _type,
  _key,
  linkType,
  "url": select(
    linkType == 'href' => href,
    linkType == 'email' => 'mailto:' + email,
    linkType == 'home' => '/',
    linkType == 'plp' => '/products',
    linkType == 'productCategory' => '/products?category=' + productCategory->title,
    linkType == 'page' => '/' + page->slug.current,
    linkType == 'product' => '/products/' + product->store.slug.current,
    linkType == 'collection' => '/collections/' + collection->store.slug.current,
  ),
  // Was \`label.length > 0\`, which isn't valid GROQ (always null), so the
  // Display Label was ignored and product links showed the Shopify title.
  "label": select(
      defined(label) && label != "" => label,
      linkType == 'email' => email,
      linkType == 'home' => 'Home',
      linkType == 'plp' => 'All Products',
      linkType == 'productCategory' => productCategory->title,
      linkType == 'page' => coalesce(page->name, page->title),
      linkType == 'product' => coalesce(product->productName, product->store.title),
      linkType == 'collection' => collection->store.title,
      "Link"
    ),
  openInNewTab
`;

export type LinkFieldsType = {
  _type: "link";
  _key: string;
  linkType:
    | "collection"
    | "email"
    | "home"
    | "href"
    | "none"
    | "page"
    | "plp"
    | "product"
    | "productCategory";
  // "none" (the new "No Link" choice) has no matching case in linkFields'
  // url select() below, so it resolves to null same as this type already
  // allowed for - no consumer needs to change to treat it as "no link".
  url: string | "/" | "/colections/all" | null;
  label: string | "All Products" | "Home" | "Link" | null;
  openInNewTab: boolean;
};

const homeSectionFields = /* groq */ `
  sectionName,
  anchorName,
  icon,
  "iconUrl": anchorIcon->image.asset->url,
  "image1": image1{asset, crop, hotspot, alt, "lqip": asset->metadata.lqip},
  "image3": image3{asset, crop, hotspot, alt, "lqip": asset->metadata.lqip},
  "image1Mobile": image1Mobile{asset, crop, hotspot, "lqip": asset->metadata.lqip},
  "image3Mobile": image3Mobile{asset, crop, hotspot, "lqip": asset->metadata.lqip},
  sectionIntro,
  sectionDescription,
  "link": link{${linkFields}}
`;

// The Site Settings singleton ("settings"); if stray extra settings
// documents exist, the singleton wins, then the most recently edited.
export const SETTINGS_QUERY = defineQuery(`
  coalesce(*[_id == "settings"][0], *[_type == "settings"] | order(_updatedAt desc)[0]){
    _type,
    _id,
    _updatedAt,
    _createdAt,
    "title": coalesce(title, "Untitled Store"),
    hideCommunity,
    metadataBase,
    defaultProductInformation,
    header{
      _type,
      headerDescription,
      announcementBar{
        _type,
        content,
        "link": links[0]{${linkFields}}
      },
      "links": links[]{${linkFields}}
    },
    footer{
      _type,
      "shopLinks": shopLinks[]{${linkFields}},
      infoLinks{
        "stockists": stockists{${linkFields}},
        "shippingAndReturns": shippingAndReturns{${linkFields}},
        "termsAndConditions": termsAndConditions{${linkFields}},
        "privacyPolicy": privacyPolicy{${linkFields}},
        "extraLinks": extraLinks[]{${linkFields}},
      },
      "connectLinks": connectLinks[]{${linkFields}},
    },
  }`);

// Enter Site splash (Site Settings): sentence, button label and the
// cursor trail images.
export const SPLASH_QUERY = defineQuery(`
  coalesce(*[_id == "settings"][0], *[_type == "settings"] | order(_updatedAt desc)[0]){
    splashText,
    splashEnterLabel,
    "images": splashGallery[defined(asset)]{
      "url": asset->url,
      "width": asset->metadata.dimensions.width,
      "height": asset->metadata.dimensions.height
    }
  }
`);

export const HOME_QUERY = defineQuery(`
  *[_type == 'home' ][0]{
    _type,
    _id,
    _updatedAt,
    _createdAt,
    "status": select(_id in path("drafts.**") => "draft", "published"),
    "name": "Home",
    "slug": "/",
    "sections": sections[]{${homeSectionFields}},
    pageSeo{${pageSeoFields}}
  }
`);

// Editable name + icon (Anchor Icon document) for the 6 anchors, keyed by their permanent
// section ID (sectionName, e.g. "PRESSURE"), in the editor's Home order.
export const ANCHOR_NAMES_QUERY = defineQuery(`
  *[_type == 'home'][0].sections[]{sectionName, anchorName, icon, "iconUrl": anchorIcon->image.asset->url, "iconFile": anchorIcon->image.asset->originalFilename}
`);

export const SHOP_QUERY = defineQuery(`
  *[_type == 'shop'][0]{
    _type,
    _id,
    _updatedAt,
    _createdAt,
    "status": select(_id in path("drafts.**") => "draft", "published"),
    "name": "Shop",
    "slug": "/products",
    "pageBuilder": pageBuilder[]{
      ${pageBuilderFields}
    },
    pageSeo{${pageSeoFields}}
  }
`);

export const PAGE_QUERY = defineQuery(`
  *[_type == 'page' && slug.current == $slug][0]{
    _type,
    _id,
    _updatedAt,
    _createdAt,
    "status": select(_id in path("drafts.**") => "draft", "published"),
    "name": coalesce(name, "Untitled Page"),
    "slug": slug.current,
    "pageBuilder": pageBuilder[]{
      ${pageBuilderFields}
    },
    pageSeo{${pageSeoFields}}
  }
`);

export const COLLECTION_QUERY = defineQuery(`
  *[_type == 'collection' && store.slug.current == $slug][0]{
    _type,
    _id,
    _updatedAt,
    _createdAt,
    "status": select(_id in path("drafts.**") => "draft", "published"),
    "name": coalesce(name, "Untitled Collection"),
    "slug": slug.current,
    store,
    "editorial": {
      "_type":'page',
      _id,
      _updatedAt,
      _createdAt,
      "status": select(_id in path("drafts.**") => "draft", "published"),
      "name": coalesce(name, "Untitled Page"),
      "slug": store.slug.current,
      pageBuilder[]{
        ${pageBuilderFields}
      },
    },
    pageSeo{${pageSeoFields}}
  }
`);

export const ALL_COLLECTIONS_QUERY = defineQuery(`
  *[_type == "collection" && defined(store.slug.current) && !store.isDeleted] | order(date desc, _updatedAt desc) {
    ...,
  }
`);

export const ALL_PRODUCTS_QUERY = defineQuery(`
  *[_type == "product" && defined(store.slug.current) && !store.isDeleted && store.status == "active"] | order(store.title asc) {
    _id,
    "gid": store.gid,
    "title": store.title,
    productName,
    "slug": store.slug.current,
    category,
    "productCategory": productCategory->title,
    "hoverImage": hoverImage{asset, crop, hotspot, "lqip": asset->metadata.lqip},
    "imageLqip": gallery[0].media.image.asset->metadata.lqip,
    // Hover Icons (up to 3), falling back to the legacy single pick.
    "hoverIconUrls": select(
      count(anchorIcons[defined(@->image.asset)]) > 0 => anchorIcons[defined(@->image.asset)]->image.asset->url,
      defined(anchorIcon->image.asset) => [anchorIcon->image.asset->url],
      []
    ),
    // Same within-category numbering as PRODUCT_QUERY's categoryPosition
    // (oldest first), so cards and the product page show the same "001".
    "categoryPosition": select(
      defined(category) => count(*[
        _type == "product" &&
        category == ^.category &&
        defined(store.slug.current) &&
        store.isDeleted != true &&
        store.status == "active" &&
        _createdAt < ^._createdAt
      ]) + 1
    ),
    "price": store.priceRange.minVariantPrice,
    "imageUrl": coalesce(gallery[0].media.image.asset->url, store.previewImageUrl),
  }
`);

// Newsletter pop-up (Site Settings > Newsletter Pop-up).
export const POPUP_QUERY = defineQuery(`
  coalesce(*[_id == "settings"][0], *[_type == "settings"] | order(_updatedAt desc)[0]){
    "enabled": coalesce(popupEnabled, true),
    "text": popupText,
    "image": popupImage{asset, crop, hotspot, alt, "lqip": asset->metadata.lqip}
  }
`);

// Site Settings > Hide Community page (true = hidden).
export const COMMUNITY_HIDDEN_QUERY = defineQuery(`
  coalesce(*[_id == "settings"][0].hideCommunity, false)
`);

// Shop page product order (Studio > Products > Product Order): product
// document IDs, first to last.
export const SHOP_PRODUCT_ORDER_QUERY = defineQuery(`
  *[_id == "shop"][0].productOrder[]._ref
`);

// Shop page's Product Category filter, in the editor's order.
export const PRODUCT_CATEGORIES_QUERY = defineQuery(`
  *[_type == "productCategory" && defined(title)] | order(coalesce(order, 9999) asc, title asc).title
`);

export const MORE_PRODUCTS_QUERY = defineQuery(`
  *[_type == "product" && _id != $skip && defined(store.slug.current) && store.status == "active" && store.isDeleted != true] | order(date desc, _updatedAt desc) [0...$limit] {
    ...,
  }
`);

// Site-wide reviews: the same list shows on every product page. Each
// review's Anchor + Number come from the product it was left for.
// Published only (drafts never show), newest first.
export const ALL_REVIEWS_QUERY = defineQuery(`
  *[_type == "review" && !(_id in path("drafts.**"))]
    | order(coalesce(date, _createdAt) desc) {
    _id,
    name,
    rating,
    body,
    age,
    hairLength,
    hairType,
    heatType,
    "productTitle": product->store.title,
    "productName": product->productName,
    "variantTitle": variant->store.title,
    "category": product->category,
    "categoryPosition": select(
      defined(product->category) => count(*[
        _type == "product" &&
        category == ^.product->category &&
        defined(store.slug.current) &&
        store.isDeleted != true &&
        store.status == "active" &&
        _createdAt < ^.product->_createdAt
      ]) + 1
    ),
  }
`);

export const PRODUCT_QUERY = defineQuery(`
  *[_type == "product" && store.slug.current == $slug] [0] {
    _type,
    _id,
    _updatedAt,
    _createdAt,
    overwriteDefaultInformationFields,
    "defaultProductInformation": *[ _type == 'settings'][0].defaultProductInformation,
    productInformation,
    productName,
    category,
    // Hover Icons (up to 3), falling back to the legacy single pick.
    "hoverIconUrls": select(
      count(anchorIcons[defined(@->image.asset)]) > 0 => anchorIcons[defined(@->image.asset)]->image.asset->url,
      defined(anchorIcon->image.asset) => [anchorIcon->image.asset->url],
      []
    ),
    // "Pressure 001": this product's 1-based position within its own
    // category, oldest first (by creation date in Sanity, i.e. when it
    // first synced from Shopify). Products deleted in Shopify don't count.
    "categoryPosition": select(
      defined(category) => count(*[
        _type == "product" &&
        category == ^.category &&
        defined(store.slug.current) &&
        store.isDeleted != true &&
        store.status == "active" &&
        _createdAt < ^._createdAt
      ]) + 1
    ),
    "relatedProducts": relatedProducts[defined(@->store.slug.current) && defined(@->category) && @->store.status == "active" && @->store.isDeleted != true]->{
      "slug": store.slug.current,
      "title": store.title,
      category,
    },
    description,
    details,
    ingredients,
    howToUse,
    shipping,
    whereWeLive,
    "status": select(_id in path("drafts.**") => "draft", "published"),
    // Shopify product status: only "active" products show on the storefront
    "isActive": store.status == "active" && store.isDeleted != true,
    "name": coalesce(name, "Untitled Page"),
    "slug": store.slug.current,
   "gallery": gallery[] {
      "mediaType": media.mediaType,
      "image": select(media.mediaType == "image" => {
        "_type": "image",
        "asset": media.image.asset,
        "crop": media.image.crop,
        "hotspot": media.image.hotspot,
        "alt": media.image.alt,
        "lqip": media.image.asset->metadata.lqip,
      }),
      "video": select(media.mediaType == "video" => {
        "playbackId": media.video.asset->playbackId,
        "aspectRatio": media.video.asset->data.aspect_ratio,
      }),
      "featuredHover": featuredHover,
    },
    pageSeo{${pageSeoFields}}
  }
`);

export const PRODUCT_METADATA_QUERY = defineQuery(`
  *[_type == "product" && store.slug.current == $slug] [0] {
    _type,
    _id,
    productName,
    store
  }
`);

export const ALL_PRODUCT_PAGES_SLUGS = defineQuery(`
  *[_type == "product" && defined(store.slug.current) && store.status == "active" && store.isDeleted != true]
  {"slug": store.slug.current, "gid": store.gid}
`);

export const ALL_COLLECTION_PAGES_SLUGS = defineQuery(`
  *[_type == "collection" && defined(store.slug.current)]
  {"slug": store.slug.current}
`);

// Legal / information pages (Privacy Policy etc), served at /<slug>.
export const LEGAL_PAGE_QUERY = defineQuery(`
  *[_type == "legalPage" && slug.current == $slug][0]{
    _id,
    _type,
    title,
    "slug": slug.current,
    lastUpdated,
    intro,
    sections[]{ _key, heading, body },
    pageSeo{${pageSeoFields}}
  }
`);

export const ALL_LEGAL_PAGE_SLUGS = defineQuery(`
  *[_type == "legalPage" && defined(slug.current)]
  {"slug": slug.current}
`);

export const ALL_PAGES_SLUGS = defineQuery(`
  *[_type == "page" && defined(slug.current)]
  {"slug": slug.current}
`);

const storyPageBuilderFields = /* groq */ `
  _key,
  _type,
  // storyMediaBlock
  "media": select(_type == "storyMediaBlock" => {
    "mediaType": media.mediaType,
    "image": select(media.mediaType == "image" => {
      "_type": "image",
      "asset": media.image.asset,
      "crop": media.image.crop,
      "hotspot": media.image.hotspot,
      "alt": media.image.alt,
      "lqip": media.image.asset->metadata.lqip,
      "dimensions": media.image.asset->metadata.dimensions,
    }),
    "video": select(media.mediaType == "video" => {
      "playbackId": media.video.asset->playbackId,
      "aspectRatio": media.video.asset->data.aspect_ratio,
    }),
  }),
  "layout": select(_type == "storyMediaBlock" => layout),
  "width": select(_type == "storyMediaBlock" => width),
  "secondMedia": select(_type == "storyMediaBlock" => {
    "mediaType": secondMedia.mediaType,
    "image": select(secondMedia.mediaType == "image" => {
      "_type": "image",
      "asset": secondMedia.image.asset,
      "crop": secondMedia.image.crop,
      "hotspot": secondMedia.image.hotspot,
      "alt": secondMedia.image.alt,
      "lqip": secondMedia.image.asset->metadata.lqip,
      "dimensions": secondMedia.image.asset->metadata.dimensions,
    }),
    "video": select(secondMedia.mediaType == "video" => {
      "playbackId": secondMedia.video.asset->playbackId,
      "aspectRatio": secondMedia.video.asset->data.aspect_ratio,
    }),
  }),
  // storyHeaderBlock
  "text": select(_type == "storyHeaderBlock" => text),
  // storyQuestionBlock
  "continuation": select(_type == "storyQuestionBlock" => continuation),
  "asker": select(_type == "storyQuestionBlock" => asker),
  "question": select(_type == "storyQuestionBlock" => question),
  "answerer": select(_type == "storyQuestionBlock" => answerer),
  "answer": select(_type == "storyQuestionBlock" => answer),
`;

export const ARCHIVE_QUERY = defineQuery(`
  *[_type == "archive"][0]{
    _type,
    _id,
    title,
    description,
    pageSeo{${pageSeoFields}}
  }
`);

export const ALL_POSTS_QUERY = defineQuery(`
  *[_type == "post" && defined(slug.current)] | order(date desc){
    _id,
    title,
    "slug": slug.current,
    authors,
    credits[]{role, name},
    date,
    readDuration,
    category,
    excerpt,
    "cover": {
      "mediaType": cover.mediaType,
      "image": select(cover.mediaType == "image" => {
        "_type": "image",
        "asset": cover.image.asset,
        "crop": cover.image.crop,
        "hotspot": cover.image.hotspot,
        "alt": cover.image.alt,
        "lqip": cover.image.asset->metadata.lqip,
      }),
      "video": select(cover.mediaType == "video" => {
        "playbackId": cover.video.asset->playbackId,
        "aspectRatio": cover.video.asset->data.aspect_ratio,
      }),
    },
  }
`);

export const POST_QUERY = defineQuery(`
  *[_type == "post" && slug.current == $slug][0]{
    _type,
    _id,
    title,
    "slug": slug.current,
    authors,
    credits[]{role, name},
    date,
    readDuration,
    category,
    excerpt,
    "cover": {
      "mediaType": cover.mediaType,
      "image": select(cover.mediaType == "image" => {
        "_type": "image",
        "asset": cover.image.asset,
        "crop": cover.image.crop,
        "hotspot": cover.image.hotspot,
        "alt": cover.image.alt,
        "lqip": cover.image.asset->metadata.lqip,
        "dimensions": cover.image.asset->metadata.dimensions,
      }),
      "video": select(cover.mediaType == "video" => {
        "playbackId": cover.video.asset->playbackId,
        "aspectRatio": cover.video.asset->data.aspect_ratio,
      }),
    },
    "pageBuilder": pageBuilder[]{
      ${storyPageBuilderFields}
    },
    pageSeo{${pageSeoFields}}
  }
`);

export const ALL_POST_SLUGS = defineQuery(`
  *[_type == "post" && defined(slug.current)]
  {"slug": slug.current}
`);
