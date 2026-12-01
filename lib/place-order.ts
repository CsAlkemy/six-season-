import { linkOrder, loadCustomer, newCustomer, saveCustomer } from "./customers";
import { loadProducts, loadSettings, orderIdsByNo, refreshStorefront, saveOrder, saveProducts } from "./data";
import { districtName, isDistrict, zonesFor } from "./districts";
import { notifyNewOrder } from "./notify";
import { taka } from "./i18n";
import { isCash, kindOf, paymentIsCash, paymentName } from "./payments";
import { deliveryFee, methodAvailable } from "./pricing";
import { moveStock, stockAlerts } from "./stock";
import type { Lang, Order, OrderItem } from "./types";
import { findVariant, variantName } from "./variants";

export interface NewOrder {
  lang: Lang;
  name: string;
  /** Already normalised. */
  phone: string;
  /**
   * True when the number is the customer's own: signed in, proven by a code, or keyed in by the team. A guest's order
   * (no SMS codes) still joins the number's history, but can't change the name and address an account has saved.
   */
  verified: boolean;
  address: string;
  note: string;
  /** lib/districts.ts id. */
  district: string;
  zoneId: string;
  methodId: string;
  trxId: string;
  lines: { id: string; variant?: string; qty: number }[];
  /**
   * Orders the team keys in for a phone or walk-in customer: hidden products can be sold, a transaction ID can wait,
   * it may start confirmed, and it may carry a discount (whole taka off the products, never more than they cost).
   */
  admin?: { startConfirmed: boolean; adminNote: string; discount?: number };
}

export type PlaceResult = { ok: true; order: Order } | { ok: false; error: "required" | "generic"; detail?: "cart" | "payment" | "zone" | "discount" };

/** "MT-261029-4821" for people, and a Blob key that sorts newest first and can't be guessed. */
export function newOrderIds(now = new Date()) {
  const ymd = now.toISOString().slice(2, 10).replace(/-/g, "");
  const no = `MT-${ymd}-${String(Math.floor(1000 + Math.random() * 9000))}`;
  return { no, id: `${String(1e13 - now.getTime()).padStart(13, "0")}-${no}-${crypto.randomUUID().slice(0, 12)}` };
}

/**
 * The one place an order is priced and filed, for the store's checkout and the admin's Create order: it prices
 * every line itself from the catalogue, takes the stock, saves the order and files it under the customer.
 */
export async function createOrder(input: NewOrder): Promise<PlaceResult> {
  const { lang, admin } = input;
  const [products, settings] = await Promise.all([loadProducts(), loadSettings()]);
  const maxQty = admin ? 99 : 20;

  const items = (Array.isArray(input.lines) ? input.lines : []).flatMap((line) => {
    const product = products.find((p) => p.id === line.id && (admin || p.active));
    const variant = product && findVariant(product, typeof line.variant === "string" ? line.variant : undefined);
    const qty = Math.floor(Number(line.qty));
    if (!product || !variant?.inStock || !(qty >= 1 && qty <= maxQty) || (variant.stock !== undefined && qty > variant.stock)) return [];
    return [{ productId: product.id, variantId: variant.id, name: product.name[lang], unit: variantName(variant, lang), price: variant.price, qty }];
  });
  if (items.length === 0 || items.length < (input.lines?.length ?? 0)) return { ok: false, error: "generic", detail: "cart" };

  const zone = settings.delivery.zones.find((z) => z.id === input.zoneId && z.active);
  if (!zone || !isDistrict(input.district)) return { ok: false, error: "required" };
  // A shopper's zone must deliver to their district, so an address outside Dhaka city can't take its rate. The team
  // can set any zone on an order they key in.
  if (!admin && !zonesFor(settings.delivery.zones, input.district).includes(zone)) return { ok: false, error: "generic", detail: "zone" };

  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  // Free delivery is earned on the products' price before any discount, as the team sees it while keying the order in.
  const fee = deliveryFee(zone, subtotal);
  const discount = Math.round(Number(admin?.discount) || 0);
  if (discount < 0 || discount > subtotal) return { ok: false, error: "generic", detail: "discount" };
  const total = subtotal - discount + fee;

  const method = settings.payments.methods.find((m) => m.id === input.methodId);
  if (!method || !methodAvailable(method, total)) return { ok: false, error: "generic", detail: "payment" };
  const trxId = isCash(method) ? "" : input.trxId;
  if (!isCash(method) && !trxId && !admin) return { ok: false, error: "required" };

  const now = new Date();
  // Four random digits can repeat within a day; couriers want a unique invoice and customers look orders up by it.
  let ids = newOrderIds(now);
  for (let tries = 0; tries < 5 && (await orderIdsByNo(ids.no).catch(() => [])).length; tries++) ids = newOrderIds(now);
  const { no, id } = ids;

  // Take the units before filing the order; a failed save puts them back. (Blob has no transactions: two
  // checkouts in the same second can still both read the old count.)
  const taken = moveStock(products, items, -1);
  if (taken.short.length) return { ok: false, error: "generic", detail: "cart" };
  const counted = taken.products.some((p, i) => p !== products[i]);
  try {
    if (counted) await saveProducts(taken.products);
  } catch (error) {
    console.error("createOrder: stock", error);
    return { ok: false, error: "generic" };
  }

  const at = now.toISOString();
  const confirmed = admin?.startConfirmed;
  const order: Order = {
    id,
    no,
    createdAt: at,
    status: confirmed ? "confirmed" : "new",
    lang,
    customer: { name: input.name, phone: input.phone, address: input.address, note: input.note },
    district: input.district,
    zone: { id: zone.id, name: zone.name[lang] },
    items,
    subtotal,
    ...(discount ? { discount } : {}),
    deliveryFee: fee,
    total,
    payment: { method: method.id, trxId, name: method.name, kind: kindOf(method) },
    history: [{ status: "new", at }, ...(confirmed ? [{ status: "confirmed" as const, at }] : [])],
    stockTaken: counted,
    // From the store by the number's signed-in account: theirs, even before the number is proven.
    ...(!admin && input.verified ? { viaAccount: true } : {}),
    ...(admin ? { source: "admin" as const, ...(admin.adminNote ? { adminNote: admin.adminNote } : {}) } : {}),
  };

  try {
    await saveOrder(order);
  } catch (error) {
    console.error("createOrder", error);
    if (counted) await saveProducts(moveStock(taken.products, items, 1).products).catch(() => {});
    return { ok: false, error: "generic" };
  }
  // Counts changed: the cached store pages show "Only 3 left" and cap quantities by them, so they refresh now.
  if (counted) refreshStorefront();
  // The team's email, sent once the response is out.
  notifyNewOrder(order, counted ? stockAlerts(products, taken.products) : []);
  // The order is in; failing to file it under the number or remember the address shouldn't fail it.
  try {
    const saved = await loadCustomer(input.phone);
    const customer = saved ?? newCustomer(input.phone);
    await Promise.all([
      linkOrder(order),
      input.verified || !saved ? saveCustomer({ ...customer, name: customer.name || input.name, address: input.address, district: input.district }) : null,
    ]);
  } catch (error) {
    console.error("createOrder: link", error);
  }
  return { ok: true, order };
}

/** What the team can change on an order: everything Create order asks except how it starts (confirmed, SMS). */
export type OrderChanges = Omit<NewOrder, "verified" | "admin"> & { adminNote: string; discount: number };

const CART_ERROR: PlaceResult = { ok: false, error: "generic", detail: "cart" };

/**
 * An order the team edits before it ships: its customer, lines, delivery, payment and discount. Lines already on it
 * keep the price it was placed at; new ones take today's. Stock moves by the difference, and what changed is noted
 * on the order. Returns the order unchanged when nothing was. The caller checks it may still be edited (editBlock).
 */
export async function editOrder(order: Order, input: OrderChanges): Promise<PlaceResult> {
  const { lang } = input;
  const [products, settings] = await Promise.all([loadProducts(), loadSettings()]);
  // A line's size as the catalogue knows it; an older line without one means the product's first size.
  const keyOf = (productId: string, variantId: string | undefined) => {
    const product = products.find((p) => p.id === productId);
    return `${productId}:${(product && findVariant(product, variantId)?.id) ?? variantId ?? ""}`;
  };
  const before = new Map(order.items.map((item) => [keyOf(item.productId, item.variantId), item]));

  const lines = Array.isArray(input.lines) ? input.lines : [];
  const items: OrderItem[] = [];
  for (const line of lines) {
    const qty = Math.floor(Number(line.qty));
    if (!(qty >= 1 && qty <= 99)) return CART_ERROR;
    const id = String(line.id);
    const product = products.find((p) => p.id === id);
    const variant = product && findVariant(product, typeof line.variant === "string" ? line.variant : undefined);
    const old = before.get(keyOf(id, typeof line.variant === "string" ? line.variant : undefined));
    if (!product || !variant) {
      // Deleted since it was ordered: the line can stay as it was, or shrink, but no more of it can be sold.
      if (!old || qty > old.qty) return CART_ERROR;
      items.push({ ...old, qty });
      continue;
    }
    // A size switched off can keep what the order already holds, not take more.
    if (!variant.inStock && qty > (old?.qty ?? 0)) return CART_ERROR;
    items.push({ productId: product.id, variantId: variant.id, name: product.name[lang], unit: variantName(variant, lang), price: old ? old.price : variant.price, qty });
  }
  if (items.length === 0 || items.length < lines.length) return CART_ERROR;

  // The order's own zone stays usable even if it has since been switched off.
  const zone = settings.delivery.zones.find((z) => z.id === input.zoneId && (z.active || z.id === order.zone.id));
  if (!zone || !isDistrict(input.district)) return { ok: false, error: "required" };
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const fee = deliveryFee(zone, subtotal);
  const discount = Math.round(Number(input.discount) || 0);
  if (discount < 0 || discount > subtotal) return { ok: false, error: "generic", detail: "discount" };
  const total = subtotal - discount + fee;

  // The same method keeps its snapshot (it may have been renamed or switched off since); a new one must be usable now.
  let payment = order.payment;
  if (input.methodId === order.payment.method) payment = { ...order.payment, trxId: paymentIsCash(order.payment) ? "" : input.trxId };
  else {
    const method = settings.payments.methods.find((m) => m.id === input.methodId);
    if (!method || !methodAvailable(method, total)) return { ok: false, error: "generic", detail: "payment" };
    payment = { method: method.id, trxId: isCash(method) ? "" : input.trxId, name: method.name, kind: kindOf(method) };
  }

  // Put back what the order held, then take what it holds now.
  const back = order.stockTaken ? moveStock(products, order.items, 1).products : products;
  const taken = moveStock(back, items, -1);
  if (taken.short.length) return CART_ERROR;
  const counted = taken.products.some((p, i) => p !== back[i]);
  const stockMoved = Boolean(order.stockTaken) || counted;

  const { discount: _discount, adminNote: _note, ...rest } = order;
  const adminNote = input.adminNote.trim();
  const next: Order = {
    ...rest,
    lang,
    customer: { name: input.name, phone: input.phone, address: input.address, note: input.note },
    district: input.district,
    zone: { id: zone.id, name: zone.name[lang] },
    items,
    subtotal,
    ...(discount ? { discount } : {}),
    deliveryFee: fee,
    total,
    payment,
    ...(adminNote ? { adminNote } : {}),
    stockTaken: counted,
  };
  const changes = describeChanges(order, next, (item) => keyOf(item.productId, item.variantId));
  if (!changes) return { ok: true, order };
  // A slip printed before a change to what it shows is out of date: the order goes back among those needing one.
  const onSlip = (o: Order) => JSON.stringify([o.customer, o.district, o.items.map((i) => [i.name, i.unit, i.qty]), o.zone.id, o.total, o.payment.method]);
  if (order.slipPrintedAt && onSlip(order) !== onSlip(next)) delete next.slipPrintedAt;
  next.edits = [...(order.edits ?? []), { at: new Date().toISOString(), changes }].slice(-20);

  try {
    if (stockMoved) await saveProducts(taken.products);
  } catch (error) {
    console.error("editOrder: stock", error);
    return { ok: false, error: "generic" };
  }
  try {
    await saveOrder(next);
  } catch (error) {
    console.error("editOrder", error);
    if (stockMoved) await saveProducts(products).catch(() => {});
    return { ok: false, error: "generic" };
  }
  if (stockMoved) refreshStorefront();
  // A new number files the order under it; the old number's list only shows orders still placed with it.
  if (next.customer.phone !== order.customer.phone) await linkOrder(next).catch((error) => console.error("editOrder: link", error));
  return { ok: true, order: next };
}

/** "Added Honey · 500 g × 1; Ghee · 1 kg 2 → 3; total ৳1,080 → ৳1,830", or "" when nothing changed. */
function describeChanges(a: Order, b: Order, key: (item: OrderItem) => string): string {
  const money = (n: number) => taka(n, "en");
  const parts: string[] = [];
  if (a.customer.name !== b.customer.name) parts.push(`name → ${b.customer.name}`);
  if (a.customer.phone !== b.customer.phone) parts.push(`phone → ${b.customer.phone}`);
  if (a.customer.address !== b.customer.address) parts.push("address");
  if ((a.district ?? "") !== (b.district ?? "")) parts.push(`district → ${districtName(b.district, "en")}`);
  if (a.customer.note !== b.customer.note) parts.push("customer's note");
  if (a.lang !== b.lang) parts.push(`language ${a.lang} → ${b.lang}`);
  const was = new Map(a.items.map((item) => [key(item), item]));
  const now = new Map(b.items.map((item) => [key(item), item]));
  for (const [k, item] of now) {
    const old = was.get(k);
    if (!old) parts.push(`added ${item.name} · ${item.unit} × ${item.qty}`);
    else if (old.qty !== item.qty) parts.push(`${item.name} · ${item.unit} ${old.qty} → ${item.qty}`);
  }
  for (const [k, item] of was) if (!now.has(k)) parts.push(`removed ${item.name} · ${item.unit}`);
  if (a.zone.id !== b.zone.id) parts.push(`delivery ${a.zone.name} → ${b.zone.name}`);
  if ((a.discount ?? 0) !== (b.discount ?? 0)) parts.push(`discount ${money(a.discount ?? 0)} → ${money(b.discount ?? 0)}`);
  if (a.payment.method !== b.payment.method) parts.push(`payment ${paymentName(a.payment, "en")} → ${paymentName(b.payment, "en")}`);
  else if (a.payment.trxId !== b.payment.trxId) parts.push("transaction ID");
  if ((a.adminNote ?? "") !== (b.adminNote ?? "")) parts.push("internal note");
  if (a.total !== b.total) parts.push(`total ${money(a.total)} → ${money(b.total)}`);
  const text = parts.join("; ");
  return text && text[0]!.toUpperCase() + text.slice(1);
}

