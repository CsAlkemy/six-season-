import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Benefits } from "@/components/benefits";
import { BuyBox } from "@/components/buy-box";
import { CashIcon, LeafIcon, TruckIcon } from "@/components/icons";
import { PostCard } from "@/components/post-card";
import { ProductGallery } from "@/components/product-gallery";
import { ratingLabel, ReviewsSection } from "@/components/reviews";
import { Stars } from "@/components/stars";
import { BanglaName } from "@/components/bangla-name";
import { Faq } from "@/components/home/faq";
import { JsonLd } from "@/components/json-ld";
import { TrackProductView } from "@/components/track-product-view";
import { isLive, newestFirst, postCover } from "@/lib/blog";
import { categoryOf } from "@/lib/categories";
import { findProduct, getPosts, getProducts, getSettings } from "@/lib/data";
import { STORE_NAME, t } from "@/lib/i18n";
import { getApprovedReviews, summarize } from "@/lib/reviews";
import { alternates, openGraph, snippet } from "@/lib/site";
import { productJsonLd } from "@/lib/structured-data";
import type { Lang } from "@/lib/types";
import { variantsOf } from "@/lib/variants";
import { langOf } from "@/lib/lang";
import { withoutLang } from "@/lib/post-html";
import { pathIn } from "@/lib/paths";

/** Products added later render on first visit, then stay static. */
export const dynamicParams = true;
export async function generateStaticParams() {
  return (await getProducts()).filter((p) => p.active).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/p/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const lang = langOf((await params).lang);
  const product = await findProduct(slug);
  if (!product) return {};
  const path = (to: Lang) => `/p/${product.slug}`;
  // The admin's own title and description (Products › Search listing), else the name and the start of the description.
  const title = product.seo?.title[lang] || product.name[lang];
  const description = product.seo?.description[lang] || snippet(product.description[lang] || t(lang).about);
  return {
    title,
    description,
    alternates: alternates(lang, path),
    openGraph: openGraph(lang, { url: path(lang), title: `${title} · ${STORE_NAME[lang]}`, description }),
  };
}

export default async function ProductPage({ params }: PageProps<"/[lang]/p/[slug]">) {
  const { slug } = await params;
  const lang = langOf((await params).lang);
  const product = await findProduct(slug);
  if (!product) notFound();
  const d = t(lang);
  const [settings, reviews, posts, all] = await Promise.all([getSettings(), getApprovedReviews(product.id).catch(() => []), getPosts(), getProducts()]);
  const summary = summarize(reviews);
  const category = categoryOf(product);
  // Posts that name this product: the guides a reader might want before buying, and a link in for those posts' readers.
  const guides = newestFirst(posts.filter((post) => isLive(post, lang) && post.products.includes(product.id))).slice(0, 3);
  const inStock = variantsOf(product).some((v) => v.inStock);

  // "Inside Dhaka 1–2 days · Outside Dhaka 2–4 days", straight from the delivery settings.
  const deliveryTimes = settings.delivery.zones
    .filter((z) => z.active)
    .map((z) => `${z.name[lang]} ${z.time[lang]}`)
    .join(" · ");
  const promises = [
    { icon: CashIcon, title: d.codTitle, body: d.codBody },
    { icon: TruckIcon, title: d.deliveryTime, body: deliveryTimes },
    { icon: LeafIcon, title: d.pureTitle, body: d.pureBody },
  ];

  return (
    <div className="container-page flex flex-col gap-12 sm:gap-16 sm:pt-5">
      <JsonLd data={productJsonLd(product, lang, reviews, summary, settings)} />
      <TrackProductView product={product} lang={lang} />
      <div className="flex flex-col gap-4 sm:gap-6">
        <nav aria-label="Breadcrumb" className="max-sm:hidden">
          <ol className="flex flex-wrap items-center gap-2 text-caption text-fg-tertiary">
            <li>
              <Link href={pathIn(lang, "/")} className="transition-colors hover:text-fg-primary">
                {STORE_NAME[lang]}
              </Link>
            </li>
            <li aria-hidden>/</li>
            <li>
              <Link href={pathIn(lang, "/shop")} className="transition-colors hover:text-fg-primary">
                {d.shop}
              </Link>
            </li>
            <li aria-hidden>/</li>
            {category && (
              <>
                <li>
                  <Link href={pathIn(lang, `/c/${category.slug}`)} className="transition-colors hover:text-fg-primary">
                    {category.name[lang]}
                  </Link>
                </li>
                <li aria-hidden>/</li>
              </>
            )}
            <li aria-current="page">{product.name[lang]}</li>
          </ol>
        </nav>

        {/* Motherhood's columns: the photo a little wider than the buy box. */}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14">
          {/* Phones: edge-to-edge photo. */}
          <div className="-mx-4 self-start overflow-hidden bg-muted sm:mx-0 sm:rounded-xl lg:sticky lg:top-28">
            <ProductGallery product={product} lang={lang} dim={!inStock} />
          </div>

          <div className="flex flex-col gap-7">
            <div className="flex flex-col gap-3">
              <div>
                <h1 className="text-h2 lg:text-h1">{product.name[lang]}</h1>
                <BanglaName name={product.name} lang={lang} className="mt-1 text-h4 text-fg-secondary" />
              </div>
              {summary.count > 0 && (
                <a href="#reviews" className="flex w-fit items-center gap-2 rounded-sm hover:underline">
                  <Stars value={summary.average} label={ratingLabel(summary, lang, d)} />
                  <span className="font-display text-body-md font-medium text-fg-secondary">{ratingLabel(summary, lang, d)}</span>
                </a>
              )}
            </div>

            <BuyBox product={product} lang={lang} d={d} />

            <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
              {promises.map(({ icon: Icon, title, body }) => (
                <li key={title} className="flex gap-4 p-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-fg-brand">
                    <Icon className="size-5" />
                  </span>
                  <span className="flex flex-col">
                    <span className="text-label-md">{title}</span>
                    <span className="font-display text-body-sm font-medium text-fg-secondary">{body}</span>
                  </span>
                </li>
              ))}
            </ul>

            {product.description[lang] && (
              <div className="flex flex-col gap-2">
                <h2 className="text-h4">{d.aboutProduct}</h2>
                <p className="text-body-lg whitespace-pre-line text-fg-secondary">{product.description[lang]}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <Benefits product={product} lang={lang} />

      {/* Cleaned when the product was saved (lib/post-html.ts), and with no photos: those go in the gallery. */}
      {product.details?.[lang] && (
        <section aria-label={d.aboutProduct}>
          <div className="post-body" dangerouslySetInnerHTML={{ __html: withoutLang(product.details[lang], lang) }} />
        </section>
      )}

      {guides.length > 0 && (
        <section className="flex flex-col gap-6">
          <h2 className="text-h3 sm:text-h2">{d.productGuides}</h2>
          <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3 xl:gap-x-8">
            {guides.map((post) => (
              <PostCard key={post.id} post={post} cover={postCover(post, all)} lang={lang} heading="h3" />
            ))}
          </div>
        </section>
      )}

      <ReviewsSection productId={product.id} reviews={reviews} summary={summary} lang={lang} d={d} />

      {/* Delivery, payment and what if something's wrong, answered where people decide; the same as the home page's. */}
      <div className="mx-auto w-full max-w-240">
        <Faq lang={lang} settings={settings} />
      </div>
    </div>
  );
}
