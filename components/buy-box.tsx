"use client";

import { useEffect, useState } from "react";

import { type Dict, taka } from "@/lib/i18n";
import type { Lang, Product } from "@/lib/types";
import { DEFAULT_LOW_STOCK } from "@/lib/stock";
import { askedVariant, cheapest, defaultVariant, groupsOf, itemId, savingPercent, SIZE_PARAM, variantName, variantsOf } from "@/lib/variants";
import { pathIn } from "@/lib/paths";

import { CardActions, QtyStepper } from "./add-to-cart";

/**
 * The product page's price, size chips, quantity and buttons; picking a size moves the price with it. A product that
 * comes in types (Jhola, Patali, Chocolate) asks for the type first, then shows that type's sizes.
 */
export function BuyBox({ product, lang, d }: { product: Product; lang: Lang; d: Dict }) {
  const variants = variantsOf(product);
  const [variantId, setVariantId] = useState(() => defaultVariant(product).id);
  const [qty, setQty] = useState(1);
  const variant = variants.find((v) => v.id === variantId) ?? variants[0]!;
  const groups = groupsOf(product);
  const group = groups.find((g) => g.variants.includes(variant)) ?? groups[0]!;
  // An address with ?size= opens on that size (Google links to each size this way); picking one puts it in the
  // address to share. Read after the page loads, so product pages stay cached and the same for everyone.
  useEffect(() => {
    const asked = askedVariant(product, window.location.search);
    if (asked) setVariantId(asked.id);
  }, [product]);
  const pick = (id: string) => {
    setVariantId(id);
    const url = new URL(window.location.href);
    url.searchParams.set(SIZE_PARAM, id);
    window.history.replaceState(window.history.state, "", url);
  };
  // A new type keeps the size the shopper was on when it has it in stock (1 kg Jhola to 1 kg Patali), else its cheapest.
  const pickType = (key: string) => {
    const next = groups.find((g) => g.key === key);
    if (!next || next === group) return;
    const same = next.variants.find((v) => v.inStock && v.label.en === variant.label.en);
    pick((same ?? cheapest(next.variants)).id);
  };
  const saving = savingPercent(variant);
  const max = Math.min(20, variant.stock ?? 20);
  const left = variant.stock !== undefined && variant.stock > 0 && variant.stock <= (product.lowStockAt ?? DEFAULT_LOW_STOCK) ? variant.stock : null;

  return (
    <div className="flex flex-col gap-6">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-display text-h2 text-fg-brand">{taka(variant.price, lang)}</span>
        {variant.compareAt && saving && (
          <>
            <s className="font-display text-body-lg text-fg-tertiary">{taka(variant.compareAt, lang)}</s>
            <span className="rounded-full bg-brand-soft px-2.5 py-1 font-display text-caption font-semibold text-fg-brand">
              {lang === "bn" ? `${saving.toLocaleString("bn-BD")}% ${d.off}` : `${d.off} ${saving}%`}
            </span>
          </>
        )}
      </p>

      {groups.length > 1 && (
        <Chips
          name="type"
          legend={d.type}
          picked={group.type![lang]}
          options={groups.map((g) => ({ value: g.key, text: g.type![lang], checked: g === group, inStock: g.variants.some((v) => v.inStock) }))}
          onPick={pickType}
        />
      )}

      {variants.length > 1 && (
        <Chips
          name="size"
          legend={d.size}
          picked={variant.label[lang]}
          options={group.variants.map((v) => ({ value: v.id, text: v.label[lang], checked: v.id === variant.id, inStock: v.inStock }))}
          onPick={pick}
        />
      )}

      {left !== null && <p className="-mt-3 font-display text-body-sm font-semibold text-soil-700">{d.onlyLeft.replace("{n}", left.toLocaleString(lang === "bn" ? "bn-BD" : "en"))}</p>}

      {variant.inStock ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <QtyStepper value={Math.min(qty, max)} onChange={setQty} max={max} />
          <div className="@container flex-1">
            <CardActions
              id={product.id}
              variant={variant.id}
              qty={Math.min(qty, max)}
              item={{ id: itemId(product, variant), name: product.name[lang], variant: variantName(variant, lang), price: variant.price }}
              cartHref={pathIn(lang, "/cart")}
              label={d.addToCart}
              addedLabel={d.added}
              buyLabel={d.buyNow}
            />
          </div>
        </div>
      ) : (
        <p className="btn w-full bg-muted text-fg-tertiary">{d.outOfStock}</p>
      )}
    </div>
  );
}

/** One row of round choices (a type, or a size), with what's picked beside the heading. Sold out shows struck through. */
function Chips({ name, legend, picked, options, onPick }: { name: string; legend: string; picked: string; options: { value: string; text: string; checked: boolean; inStock: boolean }[]; onPick: (value: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-3 text-label">
        {legend}: <span className="font-display font-medium text-fg-secondary">{picked}</span>
      </legend>
      <div className="flex flex-wrap gap-2.5">
        {options.map((o) => (
          <label
            key={o.value}
            className={`relative flex h-12 min-w-20 cursor-pointer items-center justify-center rounded-full border px-5 font-display text-body-md font-semibold transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand ${
              o.checked ? "border-brand bg-brand-soft text-fg-brand ring-1 ring-brand" : "border-border-strong bg-surface hover:border-fg-primary"
            } ${o.inStock ? "" : "text-fg-tertiary line-through decoration-1"}`}
          >
            <input type="radio" name={name} value={o.value} checked={o.checked} onChange={() => onPick(o.value)} className="sr-only" />
            {o.text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
