"use client";

import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, useState, useTransition } from "react";
import { useController, useForm, type FieldError } from "react-hook-form";

import { requestCode, verifyCode } from "@/app/(store)/[lang]/account/actions";
import { placeOrder } from "@/app/(store)/[lang]/cart/actions";
import { trackAddToCart, trackBeginCheckout, trackPurchase } from "@/lib/analytics";
import { districtName, findDistrict, guessDistrict, zonesFor } from "@/lib/districts";
import { type Dict, t, taka } from "@/lib/i18n";
import { orderFormSchema, type OrderFormInput, type OrderFormValues } from "@/lib/order-schema";
import { isCash } from "@/lib/payments";
import { sized } from "@/lib/photo-sizes";
import { deliveryFee, methodAvailable } from "@/lib/pricing";
import type { Lang, Product, Settings } from "@/lib/types";
import { defaultVariant, findVariant, itemId, variantName, variantsOf } from "@/lib/variants";
import { pathIn } from "@/lib/paths";

import { QtyStepper } from "./add-to-cart";
import { useCart } from "./cart-provider";
import { DistrictPicker } from "./district-picker";
import { CashIcon, CheckIcon, LeafIcon, PhoneIcon, PlusIcon, ReturnIcon, TrashIcon } from "./icons";
import { OtpField } from "./otp-field";
import { ProductMedia } from "./product-media";

interface Props {
  lang: Lang;
  products: Product[];
  delivery: Settings["delivery"];
  methods: Settings["payments"]["methods"];
  /** The signed-in shopper; their number is already verified, so they skip the OTP. */
  customer: { name: string; phone: string; address: string; district?: string } | null;
  /** SMS codes are on: a guest proves the number before the order goes in. Off, guests order straight away. */
  sms: boolean;
}

export function Checkout({ lang, products, delivery, methods, customer, sms }: Props) {
  const d = t(lang);
  const cart = useCart();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [placed, setPlaced] = useState<{ no: string; id: string } | null>(null);
  /** The number a code went to; set while the shopper is typing the code in. */
  const [otpPhone, setOtpPhone] = useState("");
  const [code, setCode] = useState("");
  /** The last suggestion added, read out to screen readers: its card goes once it's in the cart. */
  const [added, setAdded] = useState("");

  const zones = delivery.zones.filter((z) => z.active);
  // The district picks the delivery area. A signed-in shopper starts on their last one; otherwise it's read from the
  // address, and no area is ticked until there's a district, so nobody gets Dhaka city's rate by leaving the default.
  const startDistrict = customer?.district || guessDistrict(customer?.address ?? "") || "";
  const {
    control,
    register,
    handleSubmit,
    setValue,
    setFocus,
    setError: setFieldError,
    watch,
    formState: { errors },
  } = useForm<OrderFormInput, unknown, OrderFormValues>({
    resolver: zodResolver(orderFormSchema),
    mode: "onTouched",
    defaultValues: {
      name: customer?.name ?? "",
      phone: customer?.phone ?? "",
      address: customer?.address ?? "",
      note: "",
      district: startDistrict,
      zoneId: startDistrict ? (zonesFor(zones, startDistrict)[0]?.id ?? "") : "",
      method: "cod",
      trxId: "",
      website: "",
    },
  });
  const zoneId = watch("zoneId");
  const method = watch("method");
  const district = watch("district");
  const address = watch("address");
  const { field: districtField } = useController({ name: "district", control });
  /** The zones that deliver to the district; before one is chosen, any can be ticked. */
  const serving = district ? zonesFor(zones, district) : zones;
  const servingIds = serving.map((z) => z.id).join(" ");

  // Until the shopper picks a district themselves, the address suggests one as they type. A guess never clears it.
  const pickedDistrict = useRef(Boolean(customer?.district));
  useEffect(() => {
    if (pickedDistrict.current) return;
    const guess = guessDistrict(address ?? "");
    if (guess && guess !== district) setValue("district", guess, { shouldValidate: true });
  }, [address, district, setValue]);

  // A new district moves the ticked area to one that delivers there (none, where no zone does).
  useEffect(() => {
    if (!district) return;
    const ids = servingIds ? servingIds.split(" ") : [];
    const next = ids.includes(zoneId) ? zoneId : (ids[0] ?? "");
    if (next !== zoneId) setValue("zoneId", next, { shouldValidate: Boolean(next) });
  }, [district, zoneId, servingIds, setValue]);

  // A size the store has since removed drops out, as a hidden product does.
  const found = cart.lines.flatMap((line) => {
    const product = products.find((p) => p.id === line.id && p.active);
    const variant = product && findVariant(product, line.variant);
    return product && variant ? [{ product, variant, line }] : [];
  });
  // Sold-out sizes drop out too, and what's left on the shelf caps each quantity.
  const lines = found.filter((l) => l.variant.inStock).map((l) => ({ ...l, qty: Math.min(l.line.qty, 20, l.variant.stock ?? 20) }));
  const unavailable = cart.lines.length - lines.length;
  const subtotal = lines.reduce((sum, l) => sum + l.variant.price * l.qty, 0);
  const zone = zones.find((z) => z.id === zoneId);
  const fee = zone ? deliveryFee(zone, subtotal) : 0;
  const total = subtotal + fee;
  const tracked = lines.map((l) => ({ id: itemId(l.product, l.variant), name: l.product.name[lang], variant: variantName(l.variant, lang), price: l.variant.price, qty: l.qty }));
  const available = methods.filter((m) => methodAvailable(m, total));
  const selected = available.find((m) => m.id === method) ?? available[0];
  // Products with nothing in the cart yet, each in the size a shopper starts on, so a second item needs no detour.
  const inCart = new Set(cart.lines.map((l) => l.id));
  const extras = products.filter((p) => p.active && !inCart.has(p.id) && variantsOf(p).some((v) => v.inStock)).slice(0, 4);

  // A method can drop out as the total changes; keep the form on the one the shopper sees selected.
  useEffect(() => {
    if (selected && selected.id !== method) setValue("method", selected.id);
  }, [selected, method, setValue]);

  // Checking out has started once there's something in the cart to pay for (the cart loads from the browser a moment after the page).
  const started = useRef(false);
  useEffect(() => {
    if (started.current || tracked.length === 0) return;
    started.current = true;
    trackBeginCheckout(tracked);
  }, [tracked]);

  if (placed) {
    return (
      <div className="card mx-auto max-w-lg p-8 text-center">
        <div className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-sage-soft text-fg-sage">
          <CheckIcon className="size-7" />
        </div>
        <h1 className="text-h3">{d.orderPlaced}</h1>
        <p className="mt-2 text-fg-secondary">{d.orderPlacedBody}</p>
        <p className="mt-3 text-h4 tracking-wide text-fg-brand">{placed.no}</p>
        {!customer && <p className="mt-3 text-body-sm text-fg-tertiary">{d.keepOrderNo}</p>}
        {/* Signing up on this browser brings this order into the new account. (With SMS on, the code signed them in.) */}
        {!customer && !sms && (
          <div className="mt-6 rounded-lg bg-subtle p-4">
            <p className="text-body-sm text-fg-secondary">{d.createAccountCta}</p>
            <Link href={pathIn(lang, `/account?mode=signup`)} className="btn-secondary mt-3 h-11 px-5 text-label-md">
              {d.createAccount}
            </Link>
          </div>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {placed.id && (
            <Link href={pathIn(lang, `/track?order=${placed.no}`)} className="btn-primary">
              {d.trackOrder}
            </Link>
          )}
          <Link href={pathIn(lang, "/")} className="btn-secondary">
            {d.continueShopping}
          </Link>
        </div>
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="py-16 text-center">
        <p className="text-body-lg text-fg-secondary">{d.emptyCart}</p>
        {unavailable > 0 && <p className="mt-2 text-body-sm text-soil-700">{d.cartUnavailable}</p>}
        <Link href={pathIn(lang, `/#products`)} className="btn-primary mt-6">
          {d.continueShopping}
        </Link>
      </div>
    );
  }

  const place = async (values: OrderFormValues) => {
    const result = await placeOrder({ ...values, lang, lines: lines.map((l) => ({ id: l.product.id, variant: l.variant.id, qty: l.qty })) }).catch(() => null);
    if (result?.ok) {
      trackPurchase({ no: result.no, items: tracked, shipping: fee });
      cart.clear();
      setPlaced({ no: result.no, id: result.id });
      window.scrollTo({ top: 0 });
    } else if (result?.error === "verify") {
      setOtpPhone("");
      setError(d.errVerify);
    } else {
      setError(result?.error === "phone" ? d.errPhone : result?.error === "required" ? d.errRequired : result?.error === "busy" ? d.errBusy : result?.error === "zone" ? d.errZone : d.errGeneric);
    }
  };

  // No drawer here: the new line shows up in the list just above.
  const addExtra = (product: Product) => {
    const variant = defaultVariant(product);
    cart.add(product.id, variant.id);
    trackAddToCart({ id: itemId(product, variant), name: product.name[lang], variant: variantName(variant, lang), price: variant.price, qty: 1 });
    setAdded(`${product.name[lang]}: ${d.added}`);
  };

  const sendCode = async (phone: string) => {
    const result = await requestCode(phone, lang).catch(() => null);
    if (result?.ok) {
      setOtpPhone(phone);
      setCode("");
    } else setError(d[result?.error ?? "errSms"]);
  };

  // With SMS on, guests get a code on the first submit and place the order once it checks out. Signed-in shoppers,
  // and everyone while SMS is off, order straight away.
  const onSubmit = (values: OrderFormValues) => {
    setError("");
    // Wallets and banks are paid first, so they need the transaction ID before anything else happens.
    if (selected && !isCash(selected) && !values.trxId) {
      setFieldError("trxId", { type: "required", message: "errRequired" });
      return setFocus("trxId");
    }
    startTransition(async () => {
      if (!sms || customer?.phone === values.phone) return place(values);
      if (otpPhone !== values.phone) return sendCode(values.phone);
      if (code.length !== 6) return setError(d.errCode);
      const verified = await verifyCode({ phone: values.phone, code, name: values.name }).catch(() => null);
      if (verified?.ok) await place(values);
      else setError(d[verified?.error ?? "errGeneric"]);
    });
  };
  const verifying = sms && !customer && otpPhone !== "";
  const direct = !sms || Boolean(customer);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid items-start gap-8 lg:grid-cols-[1fr_380px]">
      {/* min-w-0: the sideways suggestion row scrolls inside the column instead of widening the page. */}
      <div className="min-w-0 space-y-8">
        {unavailable > 0 && <p className="rounded-md bg-mustard-100 p-4 text-body-sm text-soil-700" role="status">{d.cartUnavailable}</p>}
        <section className="card divide-y divide-border">
          {lines.map(({ product, variant, line, qty }) => (
            <div key={`${product.id}:${variant.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:flex-nowrap">
              <ProductMedia product={product} lang={lang} sizes="64px" className="size-16! shrink-0 rounded-md [&_svg]:size-6 [&_span]:hidden" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{product.name[lang]}</p>
                <p className="font-display text-body-md font-medium text-fg-secondary">
                  {variantName(variant, lang)} · {taka(variant.price, lang)}
                </p>
              </div>
              {/* A phone gets its own row, so the buttons can be a thumb's size without squeezing the name. */}
              <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-start sm:gap-4">
                <QtyStepper small value={qty} max={Math.min(20, variant.stock ?? 20)} onChange={(n) => cart.setQty(line.id, line.variant, n)} />
                <button type="button" onClick={() => cart.setQty(line.id, line.variant, 0)} className="grid size-11 touch-manipulation place-items-center rounded-full text-fg-tertiary hover:bg-error-soft hover:text-fg-error active:bg-error-soft sm:size-8" aria-label="Remove">
                  <TrashIcon />
                </button>
              </div>
            </div>
          ))}
          <Link href={pathIn(lang, `/#products`)} className="flex min-h-13 items-center gap-2 rounded-b-xl px-4 text-label-md text-fg-brand transition-colors hover:bg-brand-subtle">
            <PlusIcon className="size-4.5" />
            {d.browseMore}
          </Link>
        </section>

        {extras.length > 0 && (
          <section aria-labelledby="extras-title">
            <h2 id="extras-title" className="mb-2 text-body-lg font-semibold">{d.addSomethingElse}</h2>
            {/* Phones: one row that scrolls sideways, so the form isn't pushed down; two columns from 640px. Padded so the cards' shadows aren't cut off. */}
            <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pt-1 pb-3 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:p-0">
              {extras.map((product) => {
                const variant = defaultVariant(product);
                return (
                  <li key={product.id} className="card flex w-64 shrink-0 snap-start flex-col gap-3 p-3 sm:w-auto">
                    <div className="flex items-center gap-3">
                      <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-md bg-muted text-fg-tertiary">
                        {product.image ? <img {...sized(product.image, "64px")} alt="" loading="lazy" className="size-full object-cover" /> : <LeafIcon className="size-6" />}
                      </span>
                      <div className="min-w-0">
                        <p className="line-clamp-2 font-semibold leading-snug">{product.name[lang]}</p>
                        <p className="font-display text-body-sm text-fg-secondary">{variantName(variant, lang)}</p>
                      </div>
                    </div>
                    <button type="button" onClick={() => addExtra(product)} className="btn-secondary h-11 w-full px-3 text-label-md sm:px-3">
                      <PlusIcon />
                      {d.addItem} · {taka(variant.price, lang)}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        <p role="status" className="sr-only">{added}</p>

        <section>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="text-h4">{d.yourDetails}</h2>
            {/* Guests can log in and come straight back, with their details filled in. */}
            {!customer && (
              <Link href={pathIn(lang, `/account?next=${encodeURIComponent(pathIn(lang, "/cart"))}`)} className="inline-flex min-h-11 items-center text-body-sm text-fg-secondary underline underline-offset-4 hover:text-fg-brand">
                {d.haveAccount}
              </Link>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="name" className="label">{d.name}</label>
              <input id="name" autoComplete="name" aria-invalid={!!errors.name} aria-describedby="name-error" className="field" {...register("name")} />
              <FieldMessage id="name-error" error={errors.name} d={d} />
            </div>
            <div>
              <label htmlFor="phone" className="label">{d.phone}</label>
              <input id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="01XXXXXXXXX" readOnly={!!customer || verifying} aria-invalid={!!errors.phone} aria-describedby="phone-error" className="field read-only:bg-subtle read-only:text-fg-secondary" {...register("phone")} />
              <FieldMessage id="phone-error" error={errors.phone} d={d} />
              {customer && <p className="mt-1.5 text-body-sm text-fg-tertiary">{d.loggedInAs} · {customer.phone}</p>}
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="address" className="label">{d.address}</label>
              <textarea id="address" rows={2} autoComplete="street-address" aria-invalid={!!errors.address} aria-describedby="address-error" className="field" {...register("address")} />
              <FieldMessage id="address-error" error={errors.address} d={d} />
            </div>
            <div>
              <label htmlFor="district" className="label">{d.district}</label>
              <DistrictPicker
                id="district"
                lang={lang}
                value={districtField.value ?? ""}
                onChange={(id) => {
                  pickedDistrict.current = true;
                  districtField.onChange(id);
                }}
                onBlur={districtField.onBlur}
                inputRef={districtField.ref}
                invalid={!!errors.district}
                describedBy="district-error district-hint"
                labels={{ search: d.searchDistrict, empty: d.noDistrictMatch, dhaka: d.dhakaGroup, others: d.otherDistricts }}
              />
              {errors.district ? <FieldMessage id="district-error" error={errors.district} d={d} /> : <p id="district-hint" className="mt-1.5 text-body-sm text-fg-tertiary">{d.districtHint}</p>}
            </div>
            <div>
              <label htmlFor="note" className="label">{d.note}</label>
              <input id="note" aria-invalid={!!errors.note} aria-describedby="note-error" className="field" {...register("note")} />
              <FieldMessage id="note-error" error={errors.note} d={d} />
            </div>
            <input tabIndex={-1} autoComplete="off" className="hidden" aria-hidden {...register("website")} />
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-h4">{d.deliveryArea}</h2>
          <div className={`grid gap-3 ${zones.length > 2 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
            {zones.map((z) => {
              const off = !serving.includes(z);
              return (
                <Choice key={z.id} name="zone" checked={zoneId === z.id} disabled={off} onChange={() => setValue("zoneId", z.id, { shouldValidate: true })}>
                  <span className="font-semibold">{z.name[lang]}</span>
                  <span className="font-display text-body-md font-medium text-fg-secondary">
                    {taka(z.fee, lang)} · {z.time[lang]}
                    {z.freeAbove > 0 && ` · ${lang === "bn" ? `${taka(z.freeAbove, lang)} ${d.freeAbove}` : `${d.freeAbove} ${taka(z.freeAbove, lang)}`}`}
                  </span>
                  {off && <span className="text-body-sm text-fg-tertiary">{zoneLimit(z.districts, district, lang, d)}</span>}
                </Choice>
              );
            })}
          </div>
          {district && serving.length === 0 && <p role="alert" className="mt-3 rounded-md bg-error-soft p-3 text-body-sm text-fg-error">{d.noZone}</p>}
        </section>

        <section>
          <h2 className="mb-4 text-h4">{d.payment}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {available.map((m) => (
              <Choice key={m.id} name="method" checked={selected?.id === m.id} onChange={() => setValue("method", m.id)}>
                <span className="font-semibold">{m.name[lang] || m.name.en}</span>
                <span className="text-body-md text-fg-secondary">{m.instructions[lang]}</span>
              </Choice>
            ))}
          </div>
          {selected && !isCash(selected) && (
            <div className="mt-4 rounded-lg bg-subtle p-4">
              <p className="text-body-md">
                {d.sendTo} <strong>{taka(total, lang)}</strong> → <strong className="tabular-nums">{selected.account}</strong>
                {selected.accountType && ` (${selected.accountType})`}
              </p>
              <label htmlFor="trxId" className="label mt-3">{d.trxId}</label>
              <input id="trxId" aria-invalid={!!errors.trxId} aria-describedby="trxId-error" className="field uppercase" {...register("trxId")} />
              <FieldMessage id="trxId-error" error={errors.trxId} d={d} />
            </div>
          )}
        </section>
      </div>

      <aside className="card space-y-3 p-6 lg:sticky lg:top-24">
        <h2 className="text-h4">{d.orderSummary}</h2>
        {/* Only where the chosen area ships free above an amount: how much more gets there, then that it has. */}
        {zone && zone.freeAbove > 0 &&
          (subtotal >= zone.freeAbove ? (
            <p className="flex items-center gap-2 rounded-lg bg-brand-soft px-3 py-2.5 text-label-md text-fg-success">
              <CheckIcon className="size-5 shrink-0" />
              {d.freeDeliveryReached}
            </p>
          ) : (
            <div className="rounded-lg bg-brand-soft px-3 py-3">
              <p className="text-body-sm font-medium">{d.freeDeliveryNudge.replace("{amount}", taka(zone.freeAbove - subtotal, lang))}</p>
              {/* For the eye only; the sentence says it. */}
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface" aria-hidden>
                <div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${(subtotal / zone.freeAbove) * 100}%` }} />
              </div>
            </div>
          ))}
        <Row label={d.subtotal} value={taka(subtotal, lang)} />
        <Row label={d.delivery} value={!zone ? "—" : fee === 0 ? d.free : taka(fee, lang)} />
        <div className="border-t border-border pt-3">
          <Row label={d.total} value={taka(total, lang)} strong />
        </div>
        {verifying && (
          <div className="border-t border-border pt-4">
            <OtpField
              d={d}
              phone={otpPhone}
              value={code}
              onChange={setCode}
              disabled={pending}
              onResend={() => startTransition(() => sendCode(otpPhone))}
              onChangeNumber={() => {
                setOtpPhone("");
                setError("");
                setFocus("phone");
              }}
            />
          </div>
        )}
        {!direct && !verifying && <p className="text-body-sm text-fg-tertiary">{d.verifyPhoneHint}</p>}
        {error && <p className="rounded-md bg-error-soft p-3 text-body-sm text-fg-error" role="alert">{error}</p>}
        {/* With no area ticked yet the button still works: pressing it points to the District field. */}
        <button type="submit" disabled={pending || !selected || (!!district && serving.length === 0)} className="btn-primary w-full">
          {pending ? (direct || verifying ? d.placing : d.sending) : verifying ? d.verifyAndOrder : direct ? d.placeOrder : d.sendCode}
        </button>
        <ul className="flex flex-col gap-2.5 border-t border-border pt-4 text-body-sm text-fg-secondary">
          {/* Cash only while it's on offer for this total, as in the payment choices. */}
          {available.some(isCash) && (
            <li className="flex gap-2.5">
              <CashIcon className="mt-0.5 size-5 shrink-0 text-fg-brand" />
              {d.codReassure}
            </li>
          )}
          <li className="flex gap-2.5">
            <PhoneIcon className="mt-0.5 size-5 shrink-0 text-fg-brand" />
            {d.callToConfirm}
          </li>
          <li>
            {/* In a new tab, so what's typed in the form isn't lost. */}
            <Link href={pathIn(lang, `/returns`)} target="_blank" className="flex min-h-11 items-center gap-2.5 underline underline-offset-4 hover:text-fg-brand">
              <ReturnIcon className="size-5 shrink-0 text-fg-brand" />
              {d.returnsRefunds}
            </Link>
          </li>
        </ul>
      </aside>
    </form>
  );
}

function Choice({ name, checked, disabled, onChange, children }: { name: string; checked: boolean; disabled?: boolean; onChange: () => void; children: React.ReactNode }) {
  return (
    <label className={`flex gap-3 rounded-lg border p-4 transition ${disabled ? "cursor-not-allowed border-border opacity-60" : checked ? "cursor-pointer border-brand bg-brand-soft/40 ring-1 ring-brand" : "cursor-pointer border-border-strong hover:border-border-brand"}`}>
      <input type="radio" name={name} checked={checked} disabled={disabled} onChange={onChange} className="mt-1 accent-(--bg-brand)" />
      <span className="flex flex-col gap-0.5">{children}</span>
    </label>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? "text-h4" : "text-fg-secondary"}`}>
      <span>{label}</span>
      <span className={strong ? "font-display" : "font-display font-semibold text-fg-primary"}>{value}</span>
    </div>
  );
}

/** Why a zone can't be ticked: the one or two places it's only for ("Only for Dhaka city"), or that it isn't for this one. */
function zoneLimit(only: string[] | undefined, district: string, lang: Lang, d: Dict): string {
  const names = (only ?? []).map((id) => findDistrict(id)?.name[lang]).filter(Boolean);
  if (names.length && names.length <= 2) return d.onlyFor.replace("{places}", names.join(", "));
  return d.notFor.replace("{place}", districtName(district, lang));
}

/** The schema's message is a dictionary key, so errors read in the page's language. */
function FieldMessage({ id, error, d }: { id: string; error?: FieldError; d: Dict }) {
  if (!error?.message) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-body-sm font-medium text-fg-error">
      {d[error.message as keyof Dict] ?? d.errRequired}
    </p>
  );
}
