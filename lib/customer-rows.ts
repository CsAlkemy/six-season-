import { districtName } from "./districts";

/**
 * A row of the admin's customer list, and the list's tabs, filters and sorts: shared by Admin › Customers, its CSV
 * export and the table in the browser, so nothing here touches storage. The rows come from lib/customer-list.ts.
 */

export type AccountState = "proven" | "unproven" | "guest";

export const ACCOUNT_LABEL: Record<AccountState, string> = { proven: "Account", unproven: "Account, not proven", guest: "Guest" };

export interface CustomerRow {
  phone: string;
  name: string;
  email: string;
  /** lib/districts.ts id, from their latest order, else their file; "" for none. */
  district: string;
  address: string;
  account: AccountState;
  locked: boolean;
  /** Their first order or their account, whichever came first. */
  since: string;
  /** Every order placed with the number, cancelled ones included. */
  orders: number;
  delivered: number;
  cancelled: number;
  /** Delivered orders' totals. */
  spent: number;
  lastOrderAt: string | null;
  lastOrderId: string | null;
  lastOrderNo: string | null;
}

/* The list's tabs, filters and sorts, shared by the page and its CSV export. */

export const CUSTOMER_TABS = ["all", "repeat", "accounts", "guests"] as const;
export type CustomerTab = (typeof CUSTOMER_TABS)[number];
export const TAB_LABEL: Record<CustomerTab, string> = { all: "All", repeat: "Repeat buyers", accounts: "With an account", guests: "Guests" };

export const ACTIVITY = { "30": "Ordered in the last 30 days", "90": "Ordered in the last 90 days", lapsed: "No order in 90+ days", none: "No orders yet" } as const;
export const CUSTOMER_SORTS = { recent: "Latest order first", orders: "Most orders", spent: "Most spent", new: "Newest customers", name: "Name, A–Z" } as const;
type Activity = keyof typeof ACTIVITY;
type Sort = keyof typeof CUSTOMER_SORTS;

export interface CustomerQuery {
  tab?: string;
  q?: string;
  district?: string;
  activity?: string;
  sort?: string;
  page?: string;
}

const DAY = 86_400_000;
/** Placed at least two orders that weren't cancelled. */
export const isRepeat = (c: CustomerRow) => c.orders - c.cancelled >= 2;

export const TAB_MATCH: Record<CustomerTab, (c: CustomerRow) => boolean> = {
  all: () => true,
  repeat: isRepeat,
  accounts: (c) => c.account !== "guest",
  guests: (c) => c.account === "guest",
};

const ACTIVITY_MATCH: Record<Activity, (c: CustomerRow, now: number) => boolean> = {
  "30": (c, now) => Boolean(c.lastOrderAt) && now - Date.parse(c.lastOrderAt!) <= 30 * DAY,
  "90": (c, now) => Boolean(c.lastOrderAt) && now - Date.parse(c.lastOrderAt!) <= 90 * DAY,
  lapsed: (c, now) => Boolean(c.lastOrderAt) && now - Date.parse(c.lastOrderAt!) > 90 * DAY,
  none: (c) => !c.orders,
};

const SORT: Record<Sort, (a: CustomerRow, b: CustomerRow) => number> = {
  recent: (a, b) => (b.lastOrderAt ?? "").localeCompare(a.lastOrderAt ?? "") || b.since.localeCompare(a.since),
  orders: (a, b) => b.orders - a.orders || b.spent - a.spent,
  spent: (a, b) => b.spent - a.spent || b.orders - a.orders,
  new: (a, b) => b.since.localeCompare(a.since),
  name: (a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
};

/** Digits as a phone number holds them: Bangla digits read as Latin, +880 dropped. */
const phoneDigits = (q: string) => q.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6)).replace(/\D/g, "").replace(/^88(?=0)/, "");

export function readQuery(query: CustomerQuery) {
  return {
    tab: CUSTOMER_TABS.find((t) => t === query.tab) ?? "all",
    q: (query.q ?? "").trim().slice(0, 80),
    district: (query.district ?? "").slice(0, 40) || undefined,
    activity: (Object.keys(ACTIVITY) as Activity[]).find((a) => a === query.activity),
    sort: (Object.keys(CUSTOMER_SORTS) as Sort[]).find((s) => s === query.sort) ?? ("recent" as Sort),
  };
}

/** Search, district and activity: what the tabs count from. */
export function searchCustomers(rows: CustomerRow[], { q, district, activity }: ReturnType<typeof readQuery>, now = Date.now()) {
  const text = q.toLowerCase();
  const digits = phoneDigits(q);
  return rows.filter(
    (c) =>
      (!q || [c.name, c.email, c.address, districtName(c.district, "en")].some((v) => v.toLowerCase().includes(text)) || (digits.length >= 3 && c.phone.includes(digits))) &&
      (!district || c.district === district) &&
      (!activity || ACTIVITY_MATCH[activity](c, now)),
  );
}

/** The tab's rows, sorted. */
export const tabRows = (rows: CustomerRow[], { tab, sort }: ReturnType<typeof readQuery>) => rows.filter(TAB_MATCH[tab]).sort(SORT[sort]);
