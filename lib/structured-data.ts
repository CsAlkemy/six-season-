/**
 * schema.org data for Google (https://developers.google.com/search/docs/appearance/structured-data): the store
 * and site on the home page, each product with its sizes, ratings and place in the store on its own page, and
 * the blog and its posts.
 */
import { type Post, postDescription } from "./blog";
import { type Category, categoryOf } from "./categories";
import { otherLang, STORE_NAME, t } from "./i18n";
import type { RatingSummary } from "./reviews";
import { absolute, homeSeo, intlPhone, SITE_URL } from "./site";
import { type Lang, type Product, type Review, type Settings, SOCIALS, type Variant } from "./types";
import { itemId, photosOf, SIZE_PARAM, variantName, variantsOf } from "./variants";
import { pathIn } from "./paths";

const STORE_ID = `${SITE_URL}/#store`;
const WEBSITE_ID = `${SITE_URL}/#website`;
const BLOG_ID = `${SITE_URL}/#blog`;

export function storeJsonLd(lang: Lang, settings: Settings) {
  const { phone, whatsapp, email, address, social, seo } = settings.store;
  const sameAs = SOCIALS.map((s) => social[s]).filter(Boolean);
  const contactPhone = phone || whatsapp;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "OnlineStore",
        "@id": STORE_ID,
        name: STORE_NAME[lang],
        alternateName: STORE_NAME[otherLang(lang)],
        url: absolute("/"),
        logo: absolute("/logo.png"),
        description: homeSeo(lang, seo).description,
        areaServed: { "@type": "Country", name: "Bangladesh" },
        ...(phone && { telephone: intlPhone(phone) }),
        ...(email && { email }),
        ...(address[lang] && { address: { "@type": "PostalAddress", streetAddress: address[lang], addressCountry: "BD" } }),
        ...(contactPhone && {
          contactPoint: {
            "@type": "ContactPoint",
            contactType: "customer service",
            telephone: intlPhone(contactPhone),
            ...(email && { email }),
            areaServed: "BD",
            availableLanguage: ["Bengali", "English"],
          },
        }),
        ...(sameAs.length && { sameAs }),
      },
      {
        "@type": "WebSite",
        "@id": WEBSITE_ID,
        url: `${SITE_URL}/`,
        name: STORE_NAME[lang],
        alternateName: STORE_NAME[otherLang(lang)],
        inLanguage: lang,
        publisher: { "@id": STORE_ID },
      },
    ],
  };
}

/**
 * Google's merchant return policy, as the returns page states it (content/pages.tsx): returns within the days set in
 * Settings › Delivery & zones, sent back by courier at the customer's cost unless the item was damaged, spoiled or
 * wrong. Left out while the days are 0: no promise, no markup. Delivery isn't marked up: its
 * charges depend on "inside Dhaka city", which schema.org can't say, so they belong in the Merchant Center account.
 */
const returnPolicy = (lang: Lang, days: number) =>
  days > 0
    ? {
        hasMerchantReturnPolicy: {
          "@type": "MerchantReturnPolicy",
          applicableCountry: "BD",
          returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
          merchantReturnDays: days,
          returnMethod: "https://schema.org/ReturnByMail",
          returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
          merchantReturnLink: absolute(pathIn(lang, `/returns`)),
        },
      }
    : {};

/**
 * A product for Google. One size: a Product. Several: a ProductGroup with each size as its own Product, as Google
 * wants variants on one page, each with an address that opens the page on that size (`?size=`, components/buy-box.tsx).
 * Each size's sku is the same ID the Google feed and analytics use (lib/variants.ts itemId).
 */
export function productJsonLd(product: Product, lang: Lang, reviews: Review[], summary: RatingSummary, settings: Settings) {
  const url = absolute(pathIn(lang, `/p/${product.slug}`));
  const category = categoryOf(product);
  const variants = variantsOf(product);
  const grouped = variants.length > 1;
  const image = photosOf(product).map(absolute);
  const offer = (v: Variant) => ({
    "@type": "Offer",
    url: grouped ? `${url}?${SIZE_PARAM}=${encodeURIComponent(v.id)}` : url,
    price: v.price,
    priceCurrency: "BDT",
    // The was price, for Google to show struck through beside the price.
    ...(v.compareAt && v.compareAt > v.price && {
      priceSpecification: { "@type": "UnitPriceSpecification", priceType: "https://schema.org/StrikethroughPrice", price: v.compareAt, priceCurrency: "BDT" },
    }),
    availability: `https://schema.org/${v.inStock ? "InStock" : "OutOfStock"}`,
    itemCondition: "https://schema.org/NewCondition",
    seller: { "@id": STORE_ID },
    ...returnPolicy(lang, settings.returns.days),
  });
  const only = variants[0]!;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": grouped ? "ProductGroup" : "Product",
        "@id": `${url}#product`,
        name: product.name[lang],
        description: product.description[lang] || undefined,
        url,
        image,
        brand: { "@type": "Brand", name: STORE_NAME[lang] },
        ...(grouped
          ? {
              productGroupID: product.id,
              variesBy: ["https://schema.org/size"],
              hasVariant: variants.map((v) => ({
                "@type": "Product",
                sku: itemId(product, v),
                name: `${product.name[lang]} · ${variantName(v, lang)}`,
                size: v.label[lang],
                image,
                offers: offer(v),
              })),
            }
          : { sku: itemId(product, only), offers: offer(only) }),
        ...(summary.count > 0 && {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Number(summary.average.toFixed(1)),
            reviewCount: summary.count,
            bestRating: 5,
            worstRating: 1,
          },
          review: reviews.slice(0, 10).map((r) => ({
            "@type": "Review",
            author: { "@type": "Person", name: r.name },
            datePublished: r.createdAt.slice(0, 10),
            reviewBody: r.text || undefined,
            reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5, worstRating: 1 },
          })),
        }),
      },
      breadcrumb(lang, [shopCrumb(lang), ...(category ? [{ name: category.name[lang], url: absolute(pathIn(lang, `/c/${category.slug}`)) }] : []), { name: product.name[lang], url }]),
    ],
  };
}

/** store › …trail, as Google's breadcrumb data. */
const breadcrumb = (lang: Lang, trail: { name: string; url: string }[]) => ({
  "@type": "BreadcrumbList",
  itemListElement: [{ name: STORE_NAME[lang], url: absolute(pathIn(lang, "/")) }, ...trail].map((crumb, i) => ({ "@type": "ListItem", position: i + 1, name: crumb.name, item: crumb.url })),
});

/** A plain page (about, contact, delivery, privacy): what kind it is and where it sits, store › page. */
export function pageJsonLd(kind: string, slug: string, title: string, description: string, lang: Lang) {
  const url = absolute(pathIn(lang, `/${slug}`));
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": kind, "@id": `${url}#page`, name: title, description, url, inLanguage: lang, isPartOf: { "@id": WEBSITE_ID }, ...(kind === "AboutPage" && { about: { "@id": STORE_ID } }) },
      breadcrumb(lang, [{ name: title, url }]),
    ],
  };
}

const productList = (products: Product[], lang: Lang) => ({
  "@type": "ItemList",
  itemListElement: products.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: absolute(pathIn(lang, `/p/${p.slug}`)), name: p.name[lang] })),
});

/** The shop, every category's and product's parent in the trail. */
const shopCrumb = (lang: Lang) => ({ name: t(lang).shop, url: absolute(pathIn(lang, "/shop")) });

/** The shop: the products on its page as a list, and store › shop. */
export function shopJsonLd(products: Product[], lang: Lang) {
  const { url } = shopCrumb(lang);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#page`,
        name: t(lang).shop,
        description: t(lang).about,
        url,
        inLanguage: lang,
        isPartOf: { "@id": WEBSITE_ID },
        mainEntity: productList(products, lang),
      },
      breadcrumb(lang, [shopCrumb(lang)]),
    ],
  };
}

/** A category page: the products on it as a list, and store › shop › category. */
export function categoryJsonLd(category: Category, products: Product[], lang: Lang) {
  const url = absolute(pathIn(lang, `/c/${category.slug}`));
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#page`,
        name: category.title[lang],
        description: category.description[lang],
        url,
        inLanguage: lang,
        isPartOf: { "@id": WEBSITE_ID },
        mainEntity: productList(products, lang),
      },
      breadcrumb(lang, [shopCrumb(lang), { name: category.name[lang], url }]),
    ],
  };
}

const blogRef = (lang: Lang) => ({ "@type": "Blog", "@id": BLOG_ID, name: t(lang).blog, url: absolute(pathIn(lang, `/blog`)) });

/** The blog's front page: the blog and the posts on it. */
export function blogJsonLd(lang: Lang, posts: Post[]) {
  return {
    "@context": "https://schema.org",
    ...blogRef(lang),
    description: t(lang).blogLead,
    inLanguage: lang,
    publisher: { "@id": STORE_ID },
    blogPost: posts.map((post) => ({
      "@type": "BlogPosting",
      headline: post.text[lang].title,
      url: absolute(pathIn(lang, `/blog/${post.slug}`)),
      datePublished: post.published,
    })),
  };
}

/** A post, written by the store, about the products it names; and where it sits: store › blog › post. */
export function postJsonLd(post: Post, lang: Lang, products: Product[], cover?: string) {
  const url = absolute(pathIn(lang, `/blog/${post.slug}`));
  const title = post.text[lang].title;
  const description = postDescription(post, lang);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": `${url}#post`,
        headline: title,
        description,
        url,
        mainEntityOfPage: url,
        datePublished: post.published,
        dateModified: post.updated ?? post.published,
        inLanguage: lang,
        ...(cover && { image: [absolute(cover)] }),
        author: { "@type": "Organization", "@id": STORE_ID, name: STORE_NAME[lang], url: absolute("/") },
        publisher: { "@id": STORE_ID },
        isPartOf: blogRef(lang),
        about: products.map((p) => ({ "@type": "Product", name: p.name[lang], url: absolute(pathIn(lang, `/p/${p.slug}`)) })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: STORE_NAME[lang], item: absolute(pathIn(lang, "/")) },
          { "@type": "ListItem", position: 2, name: t(lang).blog, item: absolute(pathIn(lang, `/blog`)) },
          { "@type": "ListItem", position: 3, name: title, item: url },
        ],
      },
    ],
  };
}
