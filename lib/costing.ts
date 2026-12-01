/**
 * What a product costs the store, and the prices that follow from it, for the admin's Costs & pricing
 * (components/admin/product-form.tsx). The costs are kept encrypted in the vault (lib/product-costs.ts), never in
 * products.json, so no shopper can see them. This file has no secrets in it and runs in the browser too.
 *
 * One unit's cost is what it takes to buy (or make), pack and market it: buy ৳200 + marketing ৳50 + packing ৳15 is
 * ৳265. The profit goes on top of that cost: at 30%, ৳265 sells for ৳344.50, suggested as ৳350.
 */

/** One unit of one size, in taka. */
export interface SizeCost {
  buy: number;
  pack: number;
  /** Boosts, ads and the like that each unit carries. */
  marketing: number;
}

export interface ProductCosts {
  /** By size id. */
  sizes: Record<string, SizeCost>;
  /** The profit to make on top of a unit's cost, in percent of that cost. */
  markup: number;
}

export const DEFAULT_MARKUP = 30;
export const MAX_MARKUP = 1000;

export const EMPTY_COSTS: ProductCosts = { sizes: {}, markup: DEFAULT_MARKUP };

const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0);

/**
 * What the vault holds, in today's shape. Costs saved before marketing was per unit kept a month's budget and the
 * month's expected sales: each size now starts on that budget's share per unit. Their target margin carries over as
 * the profit on cost.
 */
export function readCosts(raw: unknown): ProductCosts | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { sizes?: Record<string, Partial<SizeCost>>; markup?: number; targetMargin?: number; marketing?: number; monthlyUnits?: number };
  const monthly = num(r.marketing) && num(r.monthlyUnits) ? num(r.marketing) / num(r.monthlyUnits) : 0;
  const sizes = Object.fromEntries(
    Object.entries(r.sizes ?? {}).map(([id, s]) => [id, { buy: num(s?.buy), pack: num(s?.pack), marketing: s && "marketing" in s ? num(s.marketing) : Math.round(monthly * 100) / 100 }]),
  );
  const markup = typeof r.markup === "number" ? r.markup : typeof r.targetMargin === "number" ? r.targetMargin : DEFAULT_MARKUP;
  return { sizes, markup: Math.min(Math.max(markup, 0), MAX_MARKUP) };
}

export interface SizePricing {
  /** Buying, packing and marketing for one unit: selling at this breaks even. */
  cost: number;
  /** At the current price; null without one. */
  profit: number | null;
  /** Profit as a share of the cost (0.3 is 30% on top); null without a price. */
  markup: number | null;
  /** Cost plus the profit wanted, rounded up to the next ৳10. */
  suggested: number;
}

/** Suggested prices end in 0, as the store's prices do. Rounded to paisa first, so 200 × 1.3 is 260, not 270. */
const roundUp = (amount: number) => Math.ceil(Math.round(amount * 100) / 100 / 10) * 10;

/** One unit's cost: buying, packing and marketing together. */
export const unitCost = (size: SizeCost) => Math.max(size.buy, 0) + Math.max(size.pack, 0) + Math.max(size.marketing, 0);

/**
 * One size's numbers. Null until its buying price is in, so a half-filled row shows nothing rather than a profit
 * that isn't real.
 */
export function priceSize({ cost: size, price, markup }: { cost: SizeCost; price: number; markup: number }): SizePricing | null {
  if (!(size.buy > 0)) return null;
  const cost = unitCost(size);
  const target = Math.min(Math.max(markup, 0), MAX_MARKUP) / 100;
  return {
    cost,
    profit: price > 0 ? price - cost : null,
    markup: price > 0 ? (price - cost) / cost : null,
    suggested: roundUp(cost * (1 + target)),
  };
}

/** How a size's profit sits against the target: at or over it, under it, or a loss. */
export function profitTone(p: SizePricing | null, markup: number): "success" | "pending" | "failed" | "neutral" {
  if (!p || p.markup === null) return "neutral";
  if (p.markup < 0) return "failed";
  return p.markup * 100 + 1e-9 < markup ? "pending" : "success";
}

/** True when there's nothing worth keeping: no cost typed in and the default profit. */
export const isEmptyCosts = (c: ProductCosts) =>
  c.markup === DEFAULT_MARKUP && Object.values(c.sizes).every((s) => s.buy === 0 && s.pack === 0 && s.marketing === 0);
