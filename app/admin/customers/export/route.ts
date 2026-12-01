import { isAdmin } from "@/lib/auth";
import { listCustomers } from "@/lib/customer-list";
import { ACCOUNT_LABEL, type CustomerQuery, readQuery, searchCustomers, tabRows } from "@/lib/customer-rows";
import { districtName } from "@/lib/districts";

const cell = (value: string | number) => {
  // A leading = + - @ would run as a formula in Excel; the apostrophe stops it.
  const s = String(value).replace(/^[=+\-@]/, "'$&");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" }) : "");

/** The customers matching the list's tab and filters, or the ones ticked (`phones`), as a spreadsheet. */
export async function GET(request: Request) {
  if (!(await isAdmin())) return new Response("Unauthorized", { status: 401 });
  const p = new URL(request.url).searchParams;
  const read = readQuery(Object.fromEntries(p) as CustomerQuery);
  const phones = p.get("phones")?.split(",").filter(Boolean);
  const all = await listCustomers();
  const customers = phones ? all.filter((c) => phones.includes(c.phone)) : tabRows(searchCustomers(all, read), read);
  const rows = [
    ["Name", "Mobile", "Email", "District", "Address", "Account", "Orders", "Delivered", "Cancelled", "Spent", "Last order", "Last order date", "Customer since"],
    ...customers.map((c) => [
      c.name,
      c.phone,
      c.email,
      districtName(c.district, "en"),
      c.address,
      c.locked ? "Locked" : ACCOUNT_LABEL[c.account],
      c.orders,
      c.delivered,
      c.cancelled,
      c.spent,
      c.lastOrderNo ?? "",
      date(c.lastOrderAt),
      date(c.since),
    ]),
  ];
  return new Response("﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="customers-${new Date().toISOString().slice(0, 10)}.csv"` },
  });
}
