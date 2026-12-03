import { COURIER_NAME, FAILED_STAGES, FINAL_STAGES, isActive } from "./couriers/meta";
import { paymentIsCash } from "./payments";
import type { Order, OrderEvent, OrderStatus } from "./types";

/** The admin's words for each stage. The shopper sees their own (statusNew… in i18n). */
export const STATUS_LABEL: Record<OrderStatus, string> = {
  new: "New",
  confirmed: "Confirmed",
  packing: "Packing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** The pill colour for each stage: amber while it waits on you, green once delivered. */
export const STATUS_TONE: Record<OrderStatus, "success" | "pending" | "failed" | "neutral" | "info"> = {
  new: "pending",
  confirmed: "info",
  packing: "pending",
  shipped: "info",
  delivered: "success",
  cancelled: "neutral",
};

/**
 * Money counts once the parcel is at the customer's door (cash is collected then), so revenue is Delivered orders only.
 * Confirmed, Packing and Shipped are sold but still on the way; New is waiting for a yes; Cancelled is never money.
 */
export const IN_PROGRESS_STATUSES: readonly OrderStatus[] = ["confirmed", "packing", "shipped"];

/** When the order reached a stage; orders saved before the timeline fall back to the day they were placed. */
export function reachedAt(order: Order, status: OrderStatus): string {
  return [...historyOf(order)].reverse().find((event) => event.status === status && event.at)?.at ?? order.createdAt;
}

/** The one step forward from each stage, as the button names it. */
export const NEXT_STEP: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  new: { to: "confirmed", label: "Confirm" },
  confirmed: { to: "packing", label: "Start packing" },
  packing: { to: "shipped", label: "Mark shipped" },
  shipped: { to: "delivered", label: "Mark delivered" },
};

/**
 * Before it ships, or after, once its courier says the parcel is coming back, is back, or was cancelled: then
 * cancelling puts the items back on the shelf. Otherwise, once it has left with the courier it can't be cancelled here.
 */
export const canCancel = (order: Pick<Order, "status" | "shipment">) =>
  order.status === "new" || order.status === "confirmed" || order.status === "packing" || (order.status === "shipped" && Boolean(order.shipment && FAILED_STAGES.includes(order.shipment.stage)));

/**
 * Why the team can't edit an order any more, or null while it can: until it ships, and while no courier parcel is
 * booked for it (the courier already has its address and cash to collect).
 */
export function editBlock(order: Pick<Order, "status" | "shipment">): string | null {
  if (order.status === "cancelled") return "It's cancelled.";
  if (order.status === "shipped" || order.status === "delivered") return "It has already left with the courier.";
  if (isActive(order.shipment)) return `Its ${COURIER_NAME[order.shipment.courier].en} parcel is booked. Cancel the parcel first, then edit the order.`;
  return null;
}

/** A courier parcel still on the move (booked, on its way, stuck or coming back): its order can't be deleted. */
export const parcelPending = (order: Pick<Order, "shipment">) => Boolean(order.shipment && !FINAL_STAGES.includes(order.shipment.stage));

/** Deleting puts units back only for an order that hadn't left yet; shipped and delivered ones really went. */
export const stockBackOnDelete = (order: Pick<Order, "status" | "stockTaken">) =>
  Boolean(order.stockTaken) && (order.status === "new" || order.status === "confirmed" || order.status === "packing");

/** What happened so far; orders from before the timeline get their placing and current stage. */
export function historyOf(order: Order): OrderEvent[] {
  if (order.history?.length) return order.history;
  const placed: OrderEvent = { status: "new", at: order.createdAt };
  return order.status === "new" ? [placed] : [placed, { status: order.status, at: "" }];
}

/** Moves an order on, recording when. */
export const withStatus = (order: Order, status: OrderStatus, note?: string): Order => ({
  ...order,
  status,
  history: [...historyOf(order), { status, at: new Date().toISOString(), ...(note ? { note } : {}) }],
});

/** Where the money stands, for the payment card and the list. */
export function paymentState(order: Order): { label: string; tone: "ok" | "wait" | "off" } {
  if (paymentIsCash(order.payment)) {
    if (order.status === "delivered") return { label: "Collected", tone: "ok" };
    if (order.status === "cancelled") return { label: "Not collected", tone: "off" };
    return { label: "Due on delivery", tone: "wait" };
  }
  if (order.status === "new") return { label: "Check TrxID", tone: "wait" };
  if (order.status === "cancelled") return { label: "Refund if received", tone: "off" };
  return { label: "Paid", tone: "ok" };
}

export const dhakaTime = (iso: string, style: "date" | "datetime" = "datetime") =>
  new Date(iso).toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    ...(style === "datetime" ? { timeStyle: "short" } : {}),
  });

export const itemCount = (order: Order) => order.items.reduce((sum, item) => sum + item.qty, 0);

/** "MT-261029-2565" from however a customer types it back: "mt 261029 2565", "2610292565", Bangla digits. */
export function normalizeOrderNo(raw: string): string | null {
  const latin = raw.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
  const match = /^(?:MT)?(\d{6})(\d{4})$/.exec(latin.toUpperCase().replace(/[^A-Z0-9]/g, ""));
  return match ? `MT-${match[1]}-${match[2]}` : null;
}
