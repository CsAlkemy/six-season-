import type { CSSProperties } from "react";

import { benefitPhotoOf, benefitsOf, sides } from "@/lib/benefits";
import { categoryOf } from "@/lib/categories";
import { t } from "@/lib/i18n";
import { sized } from "@/lib/photo-sizes";
import type { Benefit, Lang, Product } from "@/lib/types";

import { BenefitArt, hasBenefitArt } from "./benefit-art";
import { BenefitIcon } from "./benefit-icon";

/** One benefit: its drawing in a round badge, a bold first line and a lighter second. */
function Item({ benefit, lang, out, left }: { benefit: Benefit; lang: Lang; out: number; left: boolean }) {
  return (
    <li
      style={{ "--out": out } as CSSProperties}
      className={`flex items-center gap-4 ${left ? "lg:me-[calc(var(--out)*2.75rem)] lg:flex-row-reverse lg:text-right" : "lg:ms-[calc(var(--out)*2.75rem)]"}`}
    >
      <span className="grid size-14 shrink-0 place-items-center rounded-full bg-butter-100 text-fg-primary shadow-card sm:size-16 xl:size-18">
        <BenefitIcon name={benefit.icon} className="size-7 sm:size-8 xl:size-9" />
      </span>
      <p className="min-w-0 font-display text-body-md leading-snug sm:text-body-lg sm:leading-snug">
        <span className="block font-bold text-fg-primary">{benefit.title[lang]}</span>
        {benefit.text[lang] && <span className="block font-medium text-fg-tertiary">{benefit.text[lang]}</span>}
      </p>
    </li>
  );
}

/**
 * What the product is good for: a circle in the middle with the section's own photo (or the category's drawing), and
 * the benefits either side of it, bowing out to follow its curve. On a phone the circle comes first and the benefits
 * follow in one column. The words are the owner's (Products › Benefits), or the category's starter list until they
 * save their own.
 */
export function Benefits({ product, lang }: { product: Product; lang: Lang }) {
  const list = benefitsOf(product).filter((b) => b.title[lang]);
  if (!list.length) return null;
  const d = t(lang);
  const photo = benefitPhotoOf(product);
  const category = categoryOf(product)?.id;
  const [left = [], right = []] = sides(list);

  return (
    <section aria-labelledby="benefits-title" className="flex flex-col items-center gap-8 sm:gap-12">
      <header className="flex max-w-2xl flex-col items-center gap-1 text-center">
        <p className="font-display text-body-md font-semibold text-balance text-fg-secondary sm:text-body-lg">{product.name[lang]}</p>
        <h2 id="benefits-title" className="font-display text-h2 font-extrabold text-fresh-600 sm:text-h1">
          {d.benefitsTitle}
        </h2>
      </header>

      <div className="grid w-full items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)_minmax(0,1fr)]">
        <div className="relative mx-auto aspect-square w-64 sm:w-72 lg:order-2 lg:w-full">
          {/* A dotted ring around a warm disc, the way a plate sits on a cloth. */}
          <div aria-hidden className="absolute inset-0 rounded-full border-2 border-dotted border-mustard-500/45" />
          <div aria-hidden className="absolute inset-[7%] rounded-full bg-butter-100 shadow-[inset_0_-10px_30px_rgb(217_162_27/0.14)]" />
          {photo ? (
            <img {...sized(photo, "(min-width: 1280px) 384px, (min-width: 1024px) 320px, 288px")} alt="" loading="lazy" className="absolute inset-[7%] size-[86%] rounded-full object-cover" />
          ) : hasBenefitArt(category) ? (
            <BenefitArt category={category!} className="absolute inset-[12%] size-[76%] drop-shadow-[0_10px_12px_rgb(70_49_33/0.16)]" />
          ) : (
            <span aria-hidden className="absolute inset-0 grid place-items-center text-sage-500">
              <BenefitIcon name="leaf" className="size-1/3" />
            </span>
          )}
        </div>
        <ul className="mx-auto flex w-full max-w-md flex-col gap-5 lg:order-1 lg:max-w-none lg:items-end lg:gap-7">
          {left.map(({ benefit, out }, i) => <Item key={i} benefit={benefit} lang={lang} out={out} left />)}
        </ul>
        {right.length > 0 && (
          <ul className="mx-auto -mt-3 flex w-full max-w-md flex-col gap-5 lg:order-3 lg:mt-0 lg:max-w-none lg:gap-7">
            {right.map(({ benefit, out }, i) => <Item key={i} benefit={benefit} lang={lang} out={out} left={false} />)}
          </ul>
        )}
      </div>
    </section>
  );
}
