import { readFolderJson } from "./blob";
import type { AccountState, CustomerRow } from "./customer-rows";
import { isAccount, numberProven } from "./customers";
import { loadAllOrders } from "./data";
import type { Customer, Order } from "./types";

/**
 * The admin's customer list (Admin › Customers): everyone who has ordered, by mobile number, and everyone with an
 * account, whether or not they've ordered. Customer files say who has an account and their email; their orders say
 * the rest. Rows hold no password, so they can go to the browser. Tabs, filters and sorts: lib/customer-rows.ts.
 */

/** What the customer's orders add up to. */
function fromOrders(phone: string, orders: Order[]) {
  // Newest first, as loadAllOrders lists them.
  const latest = orders[0];
  const delivered = orders.filter((o) => o.status === "delivered");
  return {
    phone,
    orders: orders.length,
    delivered: delivered.length,
    cancelled: orders.filter((o) => o.status === "cancelled").length,
    spent: delivered.reduce((sum, o) => sum + o.total, 0),
    lastOrderAt: latest?.createdAt ?? null,
    lastOrderId: latest?.id ?? null,
    lastOrderNo: latest?.no ?? null,
    first: orders.at(-1)?.createdAt ?? null,
    latest,
  };
}

function rowOf(phone: string, record: Customer | null, orders: Order[]): CustomerRow {
  const o = fromOrders(phone, orders);
  const since = [record?.createdAt, o.first].filter((d): d is string => Boolean(d)).sort()[0] ?? new Date(0).toISOString();
  return {
    phone,
    name: o.latest?.customer.name || record?.name || "",
    email: record?.email ?? "",
    district: o.latest?.district || record?.district || "",
    address: o.latest?.customer.address || record?.address || "",
    account: (isAccount(record) ? (numberProven(record) ? "proven" : "unproven") : "guest") as AccountState,
    locked: (record?.lockedUntil ?? 0) > Date.now(),
    since,
    orders: o.orders,
    delivered: o.delivered,
    cancelled: o.cancelled,
    spent: o.spent,
    lastOrderAt: o.lastOrderAt,
    lastOrderId: o.lastOrderId,
    lastOrderNo: o.lastOrderNo,
  };
}

/** Every customer, with their orders counted. One read per customer file and per order: fine for a shop's thousands. */
export async function listCustomers(): Promise<CustomerRow[]> {
  const [records, orders] = await Promise.all([readFolderJson<Customer>("customers/").catch(() => [] as Customer[]), loadAllOrders().catch(() => [] as Order[])]);
  const byPhone = new Map<string, Order[]>();
  for (const order of orders) byPhone.set(order.customer.phone, [...(byPhone.get(order.customer.phone) ?? []), order]);
  const files = new Map(records.filter((r) => r?.phone).map((r) => [r.phone, r]));
  const phones = new Set([...byPhone.keys(), ...files.keys()]);
  return [...phones].map((phone) => rowOf(phone, files.get(phone) ?? null, byPhone.get(phone) ?? []));
}

/** One customer and their orders, newest first, or null when the store knows nothing of the number. */
export async function customerWithOrders(phone: string, record: Customer | null): Promise<{ row: CustomerRow; orders: Order[] } | null> {
  const orders = (await loadAllOrders().catch(() => [] as Order[])).filter((o) => o.customer.phone === phone);
  if (!record && !orders.length) return null;
  return { row: rowOf(phone, record, orders), orders };
}
