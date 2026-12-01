"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState, useTransition } from "react";

import { createAdminOrder, lookupCustomer, updateAdminOrder } from "@/app/admin/actions";
import { DistrictPicker } from "@/components/district-picker";
import { districtName, guessDistrict, isDistrict, zonesFor } from "@/lib/districts";
import { taka } from "@/lib/i18n";
import { isCash } from "@/lib/payments";
import { deliveryFee, methodAvailable, normalizePhone } from "@/lib/pricing";
import type { DeliveryZone, PaymentMethod } from "@/lib/types";

import { Modal, SearchField, SwitchRow, toast } from "./controls";
import { Input } from "./fields";
import { Avatar, Button, cn, ContentCard, FormField, Icon, PageBody, PageHeader, StatusPill, Table, Td, Th } from "./ui";

/** One size of one product, flattened so the picker and the lines table don't care which product it came from. */
export interface ProductOption {
  key: string;
  productId: string;
  variantId: string;
  name: string;
  nameBn: string;
  size: string;
  price: number;
  /** Units left; null when the size isn't counted (older products). */
  stock: number | null;
  inStock: boolean;
  image: string | null;
  active: boolean;
  /** On the order being edited but since deleted from the catalogue: it can stay or shrink, not be added again. */
  gone?: boolean;
}

export interface Draft {
  lang: "bn" | "en";
  phone: string;
  name: string;
  address: string;
  note: string;
  /** lib/districts.ts id; picks the zone, which the team can still change. */
  district: string;
  /** Picked by hand, so the address stops suggesting one. */
  districtPicked?: boolean;
  /** `price` is the one an edited order's line was sold at; new lines take the option's. */
  lines: { key: string; qty: number; price?: number }[];
  zoneId: string;
  methodId: string;
  trxId: string;
  adminNote: string;
  startConfirmed: boolean;
  sendSms: boolean;
  /** As typed, in taka or as a percentage of the products (by `discountIn`); "" for none. */
  discount: string;
  discountIn: DiscountUnit;
}

type DiscountUnit = "taka" | "percent";

/** An order opened for editing: the form starts from it, and saves back to it. */
export interface OrderEdit {
  id: string;
  no: string;
  /** Its total before this edit, to compare. */
  total: number;
  draft: Pick<Draft, "lang" | "phone" | "name" | "address" | "note" | "district" | "lines" | "zoneId" | "methodId" | "trxId" | "adminNote" | "discount" | "discountIn">;
  /** Units of each line (by option key) the order already holds off the shelf: it may keep them, however low stock is. */
  held: Record<string, number>;
}

const DRAFT_KEY = "mt-admin-order-draft";
const blankDraft = (zones: DeliveryZone[], methods: PaymentMethod[]): Draft => ({
  lang: "en", phone: "", name: "", address: "", note: "", district: "", lines: [], zoneId: zones.length === 1 ? zones[0]!.id : "", methodId: methods.find((m) => m.enabled)?.id ?? "cod", trxId: "", adminNote: "", startConfirmed: true, sendSms: true, discount: "", discountIn: "taka",
});
const PICKER = { search: "Search or pick the district", empty: "No match", dhaka: "Dhaka", others: "Other districts" };

/**
 * Figma-style Create order: customer, items, delivery and payment on the left; the totals and Create order on the
 * right. With `edit`, the same form edits an order that hasn't shipped, and saves back to it.
 */
export function CreateOrder({ options, zones, methods, sms, phone = "", edit }: { options: ProductOption[]; zones: DeliveryZone[]; methods: PaymentMethod[]; /** SMS is set up, so a confirmation text can go out. */ sms: boolean; /** From a customer's page: their number, which fills in the rest. */ phone?: string; edit?: OrderEdit }) {
  const router = useRouter();
  const initial = useMemo<Draft>(() => (edit ? { ...blankDraft(zones, methods), ...edit.draft, districtPicked: true } : { ...blankDraft(zones, methods), phone }), [edit, zones, methods, phone]);
  const [draft, setDraft] = useState(initial);
  const [attempted, setAttempted] = useState(false);
  const [picking, setPicking] = useState(false);
  const [returning, setReturning] = useState<{ orders: number } | null>(null);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [pending, start] = useTransition();
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  /** A district, and the zone that delivers there unless the one set already does. */
  const forDistrict = (d: Draft, district: string): Draft => {
    const serving = isDistrict(district) ? zonesFor(zones, district) : [];
    return { ...d, district, zoneId: serving.some((z) => z.id === d.zoneId) ? d.zoneId : (serving[0]?.id ?? d.zoneId) };
  };
  const setAddress = (address: string) =>
    setDraft((d) => {
      const guess = d.districtPicked ? null : guessDistrict(address);
      return guess && guess !== d.district ? forDistrict({ ...d, address }, guess) : { ...d, address };
    });
  const byKey = useMemo(() => new Map(options.map((o) => [o.key, o])), [options]);
  // Most of a size there is to sell: what's on the shelf, and on an edited order what it already holds.
  const maxFor = (o: ProductOption) => Math.min(99, o.stock === null ? 99 : o.stock + (edit?.held[o.key] ?? 0));

  // A saved draft comes back when the page opens again; opened for a customer, only if the draft was theirs (or nobody's yet).
  useEffect(() => {
    if (edit) return;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Draft;
      const theirs = !phone || !saved.phone || normalizePhone(saved.phone) === normalizePhone(phone);
      if (!theirs) return toast.info("Started a new order for this customer. The draft you had for someone else is replaced.");
      setDraft({ ...blankDraft(zones, methods), ...saved, ...(phone && { phone }), lines: (saved.lines ?? []).filter((l) => byKey.has(l.key)) });
      toast.info("Your saved draft is back");
    } catch {}
  }, [byKey, zones, methods, phone, edit]);

  const lines = draft.lines.flatMap((l) => {
    const option = byKey.get(l.key);
    return option ? [{ ...l, option, price: l.price ?? option.price }] : [];
  });
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const zone = zones.find((z) => z.id === draft.zoneId);
  const serving = isDistrict(draft.district) ? zonesFor(zones, draft.district) : [];
  const fee = zone && lines.length ? deliveryFee(zone, subtotal) : 0;
  // The team's discount comes off the products only, so it can't take more than they cost (the server checks again).
  const typed = draft.discount.trim() === "" ? 0 : Number(draft.discount);
  const discountProblem = !Number.isFinite(typed) ? "Enter a number, like 50." : draft.discountIn === "percent" ? typed > 100 && "It can't be more than 100%." : typed > subtotal && `It's more than the products cost (${taka(subtotal, "en")}).`;
  const discount = discountProblem ? 0 : Math.round(draft.discountIn === "percent" ? (subtotal * typed) / 100 : typed);
  const total = subtotal - discount + fee;
  // An edited order can keep its own method even if it has since been switched off.
  const available = methods.filter((m) => methodAvailable(m, total) || m.id === edit?.draft.methodId);
  const method = available.find((m) => m.id === draft.methodId) ?? available[0];
  useEffect(() => {
    if (method && method.id !== draft.methodId) set({ methodId: method.id });
  }, [method, draft.methodId]);

  // Typing a known customer's number fills in their name and address (on an edited order, only a new number).
  const normal = normalizePhone(draft.phone);
  useEffect(() => {
    setReturning(null);
    if (!normal || (edit && normal === normalizePhone(edit.draft.phone))) return;
    let live = true;
    lookupCustomer(normal).then((found) => {
      if (!live || !found) return;
      setReturning({ orders: found.orders });
      setDraft((d) => {
        const next = { ...d, name: d.name || found.name, address: d.address || found.address };
        const district = d.district || found.district || guessDistrict(next.address) || "";
        return district !== d.district ? forDistrict(next, district) : next;
      });
    }).catch(() => {});
    return () => { live = false; };
  }, [normal]);

  const errors = {
    phone: !normal && "Enter a Bangladeshi mobile number, like 01712345678.",
    name: !draft.name.trim() && "Add the customer's name.",
    address: draft.address.trim().length < 5 && "Add the delivery address.",
    district: !isDistrict(draft.district) && "Pick the district.",
    items: lines.length === 0 && "Add at least one product.",
    zone: !zone && "Pick a delivery zone.",
    method: !method && "No payment method fits this order.",
    discount: discountProblem,
  };
  const shown = (key: keyof typeof errors) => (attempted ? errors[key] || undefined : undefined);
  // Once there are products to measure it against, a discount that's too big says so as it's typed.
  const discountError = lines.length > 0 ? errors.discount || undefined : shown("discount");

  const addOption = (o: ProductOption) =>
    setDraft((d) => {
      const at = d.lines.findIndex((l) => l.key === o.key);
      return { ...d, lines: at >= 0 ? d.lines.map((l, i) => (i === at ? { ...l, qty: Math.min(maxFor(o), l.qty + 1) } : l)) : [...d.lines, { key: o.key, qty: 1 }] };
    });

  const saveDraft = () => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      toast.success("Draft saved on this computer");
    } catch {
      toast.error("This browser can't save drafts");
    }
  };
  const startOver = () => {
    if (!edit) try { localStorage.removeItem(DRAFT_KEY); } catch {}
    setDraft(edit ? initial : blankDraft(zones, methods));
    setAttempted(false);
    setDiscountOpen(false);
  };

  const submit = () => {
    setAttempted(true);
    if (Object.values(errors).some(Boolean)) return toast.error("Check the highlighted fields");
    const input = {
      lang: draft.lang, name: draft.name, phone: draft.phone, address: draft.address, note: draft.note, district: draft.district, zoneId: draft.zoneId, methodId: method!.id,
      trxId: draft.trxId, lines: lines.map((l) => ({ id: l.option.productId, variant: l.option.variantId, qty: l.qty })),
      adminNote: draft.adminNote, startConfirmed: draft.startConfirmed, sendSms: sms && draft.sendSms, discount,
    };
    start(async () => {
      if (edit) {
        const r = await updateAdminOrder(edit.id, input);
        if (!r.ok) return toast.error(r.error);
        toast[r.changed ? "success" : "info"](r.changed ? `Order #${edit.no} saved` : "Nothing changed");
        router.push(`/admin/orders/${edit.id}`);
        return;
      }
      const r = await createAdminOrder(input);
      if (!r.ok) return toast.error(r.error);
      try { localStorage.removeItem(DRAFT_KEY); } catch {}
      toast.success(`Order #${r.no} created`);
      if (r.smsSent === false) toast.error("The order is in, but the confirmation SMS couldn't be sent.");
      router.push(`/admin/orders/${r.id}`);
    });
  };

  const empty = draft.lines.length === 0 && !draft.phone && !draft.name && !draft.address;
  // On an edited order "Start over" undoes the changes, so it shows once there are some.
  const untouched = edit ? JSON.stringify(draft) === JSON.stringify(initial) : empty;
  const save = edit ? "Save changes" : "Create order";

  return (
    <PageBody>
      {edit ? (
        <PageHeader
          crumbs={[{ label: "Orders", href: "/admin/orders" }, { label: `#${edit.no}`, href: `/admin/orders/${edit.id}` }, { label: "Edit" }]}
          title={`Edit order #${edit.no}`}
          description="Lines already on the order keep the price it was placed at; new ones take today's. Stock moves by the difference."
          actions={
            <>
              <Button variant="outline" onClick={() => router.push(`/admin/orders/${edit.id}`)}>Cancel</Button>
              <Button loading={pending} onClick={submit}>{save}</Button>
            </>
          }
        />
      ) : (
        <PageHeader
          crumbs={[{ label: "Orders", href: "/admin/orders" }, { label: "Create" }]}
          title="Create order"
          description="For phone, WhatsApp and walk-in customers."
          actions={
            <>
              <Button variant="outline" onClick={() => router.push("/admin/orders")}>Cancel</Button>
              <Button variant="outline" disabled={empty} onClick={saveDraft}>Save draft</Button>
              <Button loading={pending} onClick={submit}>{save}</Button>
            </>
          }
        />
      )}

      <div className="flex items-start gap-4 max-lg:flex-col">
        <div className="flex min-w-0 flex-1 flex-col gap-4 max-lg:w-full">
          <ContentCard padding="md" title="Customer">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Phone" type="tel" inputMode="tel" value={draft.phone} placeholder="01XXXXXXXXX" error={shown("phone")} onChange={(phone) => set({ phone })} />
              <Input label="Name" value={draft.name} error={shown("name")} onChange={(name) => set({ name })} />
            </div>
            {returning && (
              <div className="flex items-center gap-3 rounded-md bg-brand-subtle px-4 py-3">
                <Avatar name={draft.name || "Customer"} className="size-10" />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="truncate text-label-md text-fg-primary">Returning customer</p>
                  <p className="text-caption text-fg-secondary">{returning.orders} {returning.orders === 1 ? "order" : "orders"} · name and address filled in from their last one</p>
                </div>
              </div>
            )}
            <AddressField value={draft.address} error={shown("address")} onChange={setAddress} />
            <FormField label="District" htmlFor="district" error={shown("district")} hint="Filled in from the address when it names one. It picks the delivery zone.">
              <DistrictPicker id="district" lang="en" labels={PICKER} value={draft.district} invalid={Boolean(shown("district"))} onChange={(district) => setDraft((d) => forDistrict({ ...d, districtPicked: true }, district))} />
            </FormField>
            <FormField label="Customer's language" hint={sms ? "Used for the product names on the order and the confirmation SMS." : "Used for the product names on the order."}>
              <div role="radiogroup" aria-label="Customer's language" className="inline-flex w-fit rounded-full border border-border-strong p-1">
                {(["bn", "en"] as const).map((l) => (
                  <button key={l} type="button" role="radio" aria-checked={draft.lang === l} onClick={() => set({ lang: l })} className={cn("rounded-full px-5 py-1.5 text-label-md transition-colors", draft.lang === l ? "bg-brand text-fg-inverse" : "text-fg-secondary hover:bg-muted")}>{l === "bn" ? "বাংলা" : "English"}</button>
                ))}
              </div>
            </FormField>
          </ContentCard>

          <ContentCard flush title="Items" action={<span className="pr-6"><Button variant="secondary" onClick={() => setPicking(true)}>+ Add product</Button></span>}>
            {lines.length > 0 && (
              <Table bare minWidth="min-w-150" widths={["", "w-24", "w-28", "w-28", "w-12"]} head={<><Th>Product</Th><Th>Qty</Th><Th>Price</Th><Th>Total</Th><Th><span className="sr-only">Remove</span></Th></>}>
                {lines.map((l, i) => (
                  <tr key={l.key} className="border-y border-border last:border-b-0">
                    <Td>
                      <div className="flex min-w-0 items-center gap-3">
                        {l.option.image ? <img src={l.option.image} alt="" className="size-11 shrink-0 rounded-sm object-cover" /> : <span className="size-11 shrink-0 rounded-sm bg-muted" />}
                        <div className="min-w-0">
                          <p className="line-clamp-2 text-label-md">{l.option.name}</p>
                          <p className="text-caption text-fg-secondary">{l.option.size}{l.option.gone ? " · no longer in the shop" : l.option.stock !== null && ` · ${l.option.stock} in stock`}</p>
                        </div>
                      </div>
                    </Td>
                    <Td>
                      <input type="number" min={1} max={maxFor(l.option)} value={l.qty} aria-label={`Quantity of ${l.option.name}, ${l.option.size}`} onChange={(e) => { const qty = Math.round(Number(e.target.value)); if (Number.isFinite(qty)) set({ lines: draft.lines.map((x, j) => (j === i ? { ...x, qty: Math.min(Math.max(qty, 1), maxFor(l.option)) } : x)) }); }} className="h-10 w-full rounded-md border border-border-strong bg-surface px-3 text-label-md outline-none focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand-soft" />
                    </Td>
                    <Td>
                      {taka(l.price, "en")}
                      {/* An edited order's line keeps the price it was sold at; say when the shop's has moved since. */}
                      {l.price !== l.option.price && !l.option.gone && <span className="block text-caption text-fg-tertiary">Now {taka(l.option.price, "en")}</span>}
                    </Td>
                    <Td>{taka(l.price * l.qty, "en")}</Td>
                    <Td><button type="button" aria-label={`Remove ${l.option.name}, ${l.option.size}`} onClick={() => set({ lines: draft.lines.filter((_, j) => j !== i) })} className="grid size-8 place-items-center rounded-full text-fg-secondary hover:bg-error-soft hover:text-fg-error"><Icon name="x" /></button></Td>
                  </tr>
                ))}
              </Table>
            )}
            {lines.length === 0 && <p className="px-6 py-8 text-center text-body-sm text-fg-secondary">No products yet. Add one to start the order.</p>}
            {shown("items") && <p className="px-6 pt-3 text-caption text-fg-error">{shown("items")}</p>}
          </ContentCard>

          <ContentCard padding="md" title="Delivery & payment">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Delivery zone"
                htmlFor="zone"
                error={shown("zone")}
                // The team can override, but should see when it's not what the shop would charge.
                hint={zone && serving.length > 0 && !serving.includes(zone) ? `Not the usual zone for ${districtName(draft.district, "en")}: the shop would charge ${serving.map((z) => z.name.en).join(" or ")}.` : undefined}
              >
                <select id="zone" value={draft.zoneId} onChange={(e) => set({ zoneId: e.target.value })} className="field">
                  {!zone && <option value="" disabled>Pick the district first</option>}
                  {zones.map((z) => <option key={z.id} value={z.id}>{z.name.en} · {taka(z.fee, "en")}{z.freeAbove ? ` (free above ${taka(z.freeAbove, "en")})` : ""}</option>)}
                </select>
              </FormField>
              <FormField label="Payment" htmlFor="method" error={shown("method")}>
                <select id="method" value={method?.id ?? ""} onChange={(e) => set({ methodId: e.target.value })} className="field" disabled={available.length === 0}>
                  {available.map((m) => <option key={m.id} value={m.id}>{m.name.en}</option>)}
                </select>
              </FormField>
            </div>
            {method && !isCash(method) && (
              <div className="flex flex-col gap-3 rounded-md bg-muted p-4">
                <p className="text-body-sm text-fg-secondary">{method.instructions.en} <strong className="tabular-nums text-fg-primary">{method.account}</strong>{method.accountType && ` (${method.accountType})`}</p>
                <Input label="Transaction ID (if they've already paid)" value={draft.trxId} onChange={(trxId) => set({ trxId: trxId.toUpperCase() })} hint="You can leave it empty and check it later." />
              </div>
            )}
            <FormField label="Customer's note" htmlFor="cust-note"><input id="cust-note" value={draft.note} onChange={(e) => set({ note: e.target.value })} placeholder="e.g. Call before delivery" className="field" /></FormField>
            <FormField label="Internal note" htmlFor="int-note" hint="Only your team sees this."><textarea id="int-note" rows={2} value={draft.adminNote} onChange={(e) => set({ adminNote: e.target.value })} className="field" /></FormField>
          </ContentCard>
        </div>

        <div className="flex w-85 shrink-0 flex-col gap-4 max-lg:w-full lg:sticky lg:top-0">
          <ContentCard padding="md" title="Order summary">
            <dl className="flex flex-col gap-4">
              <Row label="Subtotal" value={taka(subtotal, "en")} />
              {discount > 0 && <Row label={draft.discountIn === "percent" ? `Discount · ${typed}%` : "Discount"} value={`−${taka(discount, "en")}`} />}
              <Row label={`Delivery${zone ? ` · ${zone.name.en}` : ""}`} value={!zone || lines.length === 0 ? "—" : fee ? taka(fee, "en") : "Free"} />
              <div className="flex justify-between gap-4 text-h4 text-fg-primary"><dt>Total</dt><dd>{taka(total, "en")}</dd></div>
              {edit && edit.total !== total && <p className="-mt-3 text-right text-caption text-fg-secondary">Was {taka(edit.total, "en")}</p>}
            </dl>
            {discountOpen || draft.discount !== "" ? (
              <DiscountField
                value={draft.discount}
                unit={draft.discountIn}
                error={discountError}
                autoFocus={discountOpen}
                onChange={(discount) => set({ discount })}
                onUnit={(discountIn) => set({ discountIn })}
                onRemove={() => { set({ discount: "" }); setDiscountOpen(false); }}
              />
            ) : (
              <Button variant="link" size="inline" className="self-start" onClick={() => setDiscountOpen(true)}>+ Add a discount</Button>
            )}
            <Button className="w-full" loading={pending} onClick={submit}>{save}</Button>
            {!edit && <SwitchRow label="Start as confirmed" description="You've already agreed it with the customer" checked={draft.startConfirmed} onCheckedChange={(startConfirmed) => set({ startConfirmed })} />}
            {!edit && sms && <SwitchRow label="Send confirmation SMS" checked={draft.sendSms} onCheckedChange={(sendSms) => set({ sendSms })} />}
          </ContentCard>
          {!untouched && <Button variant="link" size="inline" className="self-center text-fg-secondary" onClick={startOver}>{edit ? "Undo changes" : "Start over"}</Button>}
        </div>
      </div>

      <ProductPicker open={picking} onOpenChange={setPicking} options={options.filter((o) => !o.gone)} inCart={draft.lines.map((l) => l.key)} onAdd={(o) => { addOption(o); }} />
    </PageBody>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 text-body-sm">
      <dt className="text-fg-secondary">{label}</dt>
      <dd className="font-semibold text-fg-primary">{value}</dd>
    </div>
  );
}

/** A discount for this order, in taka or as a percentage of the products: for a regular customer, a make-good, a price agreed on the phone. */
function DiscountField({ value, unit, error, autoFocus, onChange, onUnit, onRemove }: { value: string; unit: DiscountUnit; error?: React.ReactNode; autoFocus: boolean; onChange: (value: string) => void; onUnit: (unit: DiscountUnit) => void; onRemove: () => void }) {
  const id = useId();
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-4">
        <label htmlFor={id} className="text-label-md text-fg-primary">Discount</label>
        <Button variant="link" size="inline" className="text-fg-secondary" onClick={onRemove}>Remove</Button>
      </div>
      <div className="flex gap-2">
        <input id={id} autoFocus={autoFocus} inputMode="decimal" value={value} placeholder="0" aria-invalid={error ? true : undefined} onChange={(e) => onChange(e.target.value.replace(/[^\d.]/g, ""))} className="field min-w-0 flex-1" />
        <div role="radiogroup" aria-label="Discount in" className="inline-flex shrink-0 rounded-full border border-border-strong p-1">
          {(["taka", "percent"] as const).map((u) => (
            <button key={u} type="button" role="radio" aria-checked={unit === u} aria-label={u === "taka" ? "Taka" : "Percent"} onClick={() => onUnit(u)} className={cn("min-w-11 rounded-full px-3 text-label-md transition-colors", unit === u ? "bg-brand text-fg-inverse" : "text-fg-secondary hover:bg-muted")}>{u === "taka" ? "৳" : "%"}</button>
          ))}
        </div>
      </div>
      {error ? <p className="text-caption text-fg-error">{error}</p> : <p className="text-caption text-fg-tertiary">Comes off the products, not delivery. The customer sees it on the invoice.</p>}
    </div>
  );
}

function AddressField({ value, error, onChange }: { value: string; error?: React.ReactNode; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <FormField label="Delivery address" htmlFor={id} error={error}>
      <textarea id={id} rows={2} value={value} aria-invalid={error ? true : undefined} onChange={(e) => onChange(e.target.value)} className="field" />
    </FormField>
  );
}

/** "+ Add product": every size on sale, best matches first. Hidden products can be sold by phone, sold-out sizes can't. */
function ProductPicker({ open, onOpenChange, options, inCart, onAdd }: { open: boolean; onOpenChange: (open: boolean) => void; options: ProductOption[]; inCart: string[]; onAdd: (option: ProductOption) => void }) {
  const [query, setQuery] = useState("");
  useEffect(() => { if (open) setQuery(""); }, [open]);
  const term = query.trim().toLowerCase();
  const results = options.filter((o) => !term || o.name.toLowerCase().includes(term) || o.nameBn.includes(term) || o.size.toLowerCase().includes(term));
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Add a product" description="Search by name or size. Tap a row to add one more.">
      <SearchField autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. ghee, 500 g" aria-label="Search products" />
      <ul className="flex max-h-90 flex-col overflow-y-auto rounded-md border border-border">
        {results.length === 0 ? (
          <li className="px-4 py-6 text-center text-body-sm text-fg-secondary">Nothing matches “{query}”.</li>
        ) : results.map((o) => {
          const out = !o.inStock;
          const added = inCart.includes(o.key);
          return (
            <li key={o.key} className="border-b border-border last:border-b-0">
              <button type="button" disabled={out} onClick={() => onAdd(o)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50">
                {o.image ? <img src={o.image} alt="" className="size-10 shrink-0 rounded-sm object-cover" /> : <span className="size-10 shrink-0 rounded-sm bg-muted" />}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-label-md text-fg-primary">{o.name} <span className="font-normal text-fg-secondary">· {o.size}</span></span>
                  <span className="text-caption text-fg-secondary">{out ? "Out of stock" : o.stock === null ? "In stock" : `${o.stock} in stock`}{!o.active && " · hidden on the store"}</span>
                </span>
                {added && <StatusPill tone="info">Added</StatusPill>}
                <span className="shrink-0 text-label-md text-fg-primary">{taka(o.price, "en")}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
