import type { CSSProperties } from "react";

import { benefitPhotosOf, benefitsOf, bends } from "@/lib/benefits";
import { blurStyle } from "@/lib/blur-style";
import { categoryOf } from "@/lib/categories";
import { t } from "@/lib/i18n";
import { sized } from "@/lib/photo-sizes";
import type { Lang, Product, Text } from "@/lib/types";

import { BenefitIcon } from "./benefit-icon";
import { BenefitsTrail } from "./benefits-trail";
import { LeafIcon } from "./icons";
import { TONE } from "./product-media";

/** The warm brown the labels are inked in, mustard into clay. */
const INK = "bg-linear-to-b from-mustard-500 to-clay-600 bg-clip-text text-transparent";

/** Three short strokes flaring off a label's corner. */
function Flare({ flip }: { flip: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={`absolute -top-5 size-6 text-fg-primary sm:-top-6 sm:size-7 ${flip ? "-right-5 -scale-x-100 sm:-right-7" : "-left-5 sm:-left-7"}`}>
      <path d="M16.5 16.5 9 9M19.5 14.5l-.8-8.5M14.5 19.5 6 18.7" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" />
    </svg>
  );
}

/**
 * A bend's photo, tilted over a grey band that fades out to the side, with a label beside it: the Bangla name over
 * the name on the first, and on the second the tagline (or the category) the same way. A photo cut out on a clear
 * background floats like a jar on a shelf; an ordinary one shows as a tilted card.
 */
function Showcase({ product, lang, photo, label, flip }: { product: Product; lang: Lang; photo: string | undefined; label: { small: string; big: string }; flip: boolean }) {
  return (
    <div className={`relative flex items-center ${flip ? "flex-row-reverse lg:order-2" : ""}`}>
      {/* White, not grey, so it lifts off the season's tint the same way it would off plain paper. */}
      <div aria-hidden className={`absolute inset-y-[14%] from-transparent to-white/55 ${flip ? "right-0 left-[16%] bg-linear-to-l" : "right-[16%] left-0 bg-linear-to-r"}`} />
      <div className={`relative z-10 flex min-w-0 flex-1 flex-col py-6 ${flip ? "ps-5 sm:ps-8" : "ps-6 pe-3 sm:ps-10"}`}>
        {(label.small || label.big) && (
          <p className="relative w-fit font-display">
            <Flare flip={flip} />
            {label.small && (
              <span lang="bn" className="block text-body-lg font-bold text-fg-primary sm:text-h4">
                {label.small}
              </span>
            )}
            {label.big && <span className={`block pb-1 text-h4 leading-tight font-extrabold sm:text-h2 sm:leading-tight ${INK}`}>{label.big}</span>}
          </p>
        )}
      </div>
      <div className="relative z-10 w-[52%] shrink-0 py-6 sm:py-10 lg:w-[56%]">
        {photo ? (
          <img
            {...sized(photo, "(min-width: 1024px) 340px, 52vw")}
            alt=""
            loading="lazy"
            style={blurStyle(product.blur?.[photo])}
            className={`aspect-square w-full rounded-[2rem] object-cover drop-shadow-[0_18px_22px_rgb(29_29_27/0.2)] ${flip ? "rotate-6" : "-rotate-6"}`}
          />
        ) : (
          <div className={`grid aspect-square w-full place-items-center rounded-[2rem] ${TONE[product.tone]} ${flip ? "rotate-6" : "-rotate-6"}`}>
            <LeafIcon className="size-12" />
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * What the product is good for, as an infographic: badges on a dotted path winding past the product's photo, four to
 * a bend, the second bend mirrored. On a phone each bend's photo comes first, then its badges down the side. The
 * words are the owner's (Products › Benefits), or the category's starter list until they save their own.
 */
export function Benefits({ product, lang }: { product: Product; lang: Lang }) {
  const list = benefitsOf(product).filter((b) => b.title[lang]);
  if (!list.length) return null;
  const d = t(lang);
  const photos = benefitPhotosOf(product);
  const category = categoryOf(product);
  const bn = (text: Text | undefined) => (lang === "bn" ? "" : (text?.bn ?? ""));
  const second = product.tagline?.[lang] ? product.tagline : category?.name;
  const labels = [
    { small: bn(product.name), big: product.name[lang] },
    { small: bn(second), big: second?.[lang] ?? "" },
  ];

  return (
    <section aria-labelledby="benefits-title" className="flex flex-col gap-8 sm:gap-12">
      <header className="flex flex-col items-center text-center">
        <p className={`font-display text-h4 font-bold sm:text-h3 ${INK}`}>{product.name[lang]}</p>
        <h2 id="benefits-title" className="font-display text-h2 font-extrabold text-fresh-600 sm:text-h1 lg:text-[4rem] lg:leading-[1.1]">
          {d.benefitsTitle}
        </h2>
      </header>

      <div className="relative flex flex-col gap-12 lg:gap-8 lg:pt-28 lg:pb-16">
        <BenefitsTrail />
        {bends(list).map((part, i) => {
          const flip = i % 2 === 1;
          return (
            <div key={i} data-bend className="grid items-center gap-4 lg:grid-cols-2 lg:gap-6">
              <Showcase product={product} lang={lang} photo={photos[i] ?? photos[0]} label={labels[i] ?? labels[0]!} flip={flip} />
              <ul className={`flex flex-col gap-5 lg:gap-7 ${flip ? "lg:items-end lg:pe-4 xl:pe-10" : "lg:ps-4 xl:ps-10"}`}>
                {part.map(({ benefit, out }, j) => (
                  <li
                    key={j}
                    style={{ "--out": out } as CSSProperties}
                    className={`flex items-center gap-4 ms-[calc(var(--out)*1.75rem)] sm:gap-5 ${flip ? "lg:ms-0 lg:me-[calc(var(--out)*6.5rem)] lg:flex-row-reverse lg:text-right" : "lg:ms-[calc(var(--out)*6.5rem)]"}`}
                  >
                    <span data-badge className="relative z-10 grid size-16 shrink-0 place-items-center rounded-full bg-butter-100 text-fg-primary sm:size-20 lg:size-24">
                      <BenefitIcon name={benefit.icon} className="size-8 sm:size-10 lg:size-12" />
                    </span>
                    <p className="font-display text-body-lg leading-snug sm:text-h4 sm:leading-snug">
                      <span className="block font-bold text-fg-primary">{benefit.title[lang]}</span>
                      {benefit.text[lang] && <span className="block font-medium text-fg-tertiary">{benefit.text[lang]}</span>}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
