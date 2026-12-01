"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ACCOUNT_LABEL, type AccountState, type CustomerRow } from "@/lib/customer-rows";
import { districtName } from "@/lib/districts";
import { taka } from "@/lib/i18n";
import { dhakaTime } from "@/lib/orders";
import { waNumber } from "@/lib/site";

import { BulkBar, DataTable, RowMenu, toast, type Column } from "./controls";
import { Avatar, EmptyState, StatusPill, type StatusTone } from "./ui";

const ACCOUNT_TONE: Record<AccountState, StatusTone> = { proven: "success", unproven: "pending", guest: "neutral" };
/** Short enough for the column; the full words are in the pill's tooltip and on the customer's page. */
const ACCOUNT_SHORT: Record<AccountState, string> = { proven: "Account", unproven: "Unproven", guest: "Guest" };

function AccountPill({ c }: { c: CustomerRow }) {
  return (
    <span title={c.locked ? "Locked after too many wrong passwords" : ACCOUNT_LABEL[c.account]}>
      <StatusPill tone={c.locked ? "failed" : ACCOUNT_TONE[c.account]}>{c.locked ? "Locked" : ACCOUNT_SHORT[c.account]}</StatusPill>
    </span>
  );
}

export const customerHref = (phone: string) => `/admin/customers/${phone}`;

const copy = (text: string, done: string) =>
  navigator.clipboard
    ?.writeText(text)
    .then(() => toast.success(done))
    .catch(() => toast.error("Couldn't copy."));

/** "3 orders", and how they went. */
function OrdersCell({ c }: { c: CustomerRow }) {
  if (!c.orders) return <span className="text-fg-tertiary">None yet</span>;
  const parts = [c.delivered && `${c.delivered} delivered`, c.cancelled && `${c.cancelled} cancelled`].filter(Boolean);
  return (
    <span className="flex flex-col">
      <span className="text-label-md">{c.orders}</span>
      {parts.length > 0 && <span className="text-caption text-fg-secondary">{parts.join(" · ")}</span>}
    </span>
  );
}

/**
 * Admin › Customers: name and number, where they are, their orders and what they've spent, their latest order and
 * whether they have an account. A row opens the customer; ticked rows can be exported or their numbers copied.
 */
export function CustomersTable({ customers, filtered, clearHref, exportHref }: { customers: CustomerRow[]; filtered: boolean; clearHref: string; exportHref: string }) {
  const router = useRouter();
  const [picked, setPicked] = useState<Set<string>>(new Set());

  const menu = (c: CustomerRow) => [
    { label: "Open customer", onSelect: () => router.push(customerHref(c.phone)) },
    { label: "Their orders", disabled: !c.orders, onSelect: () => router.push(`/admin/orders?q=${c.phone}`) },
    { label: "New order for them", onSelect: () => router.push(`/admin/orders/new?phone=${c.phone}`) },
    { separator: true as const },
    { label: "WhatsApp", onSelect: () => window.open(`https://wa.me/${waNumber(c.phone)}`, "_blank", "noopener") },
    { label: "Copy number", onSelect: () => copy(c.phone, `Copied ${c.phone}`) },
  ];

  const columns: Column<CustomerRow>[] = [
    {
      key: "customer",
      header: "Customer",
      cell: (c) => (
        <Link href={customerHref(c.phone)} className="flex items-center gap-3 hover:text-fg-brand">
          <Avatar name={c.name || "?"} className="size-10" />
          <span className="min-w-0">
            <span className="block truncate text-label-md">{c.name || "No name"}</span>
            <span className="block truncate text-caption text-fg-secondary tabular-nums">{c.phone}</span>
          </span>
        </Link>
      ),
    },
    { key: "district", header: "District", width: "w-32", cell: (c) => <span className="block truncate text-fg-secondary">{districtName(c.district, "en") || "—"}</span> },
    { key: "orders", header: "Orders", width: "w-32", cell: (c) => <OrdersCell c={c} /> },
    { key: "spent", header: "Spent", width: "w-24", cell: (c) => (c.spent ? <span className="text-label-md tabular-nums">{taka(c.spent, "en")}</span> : <span className="text-fg-tertiary">—</span>) },
    {
      key: "last",
      header: "Last order",
      width: "w-32",
      cell: (c) =>
        c.lastOrderAt ? (
          <span className="flex flex-col">
            <span>{dhakaTime(c.lastOrderAt, "date")}</span>
            {c.lastOrderId && <Link href={`/admin/orders/${c.lastOrderId}`} className="w-fit text-caption text-fg-brand underline-offset-4 hover:underline">#{c.lastOrderNo}</Link>}
          </span>
        ) : (
          <span className="text-fg-tertiary">—</span>
        ),
    },
    { key: "account", header: "Account", width: "w-32", cell: (c) => <AccountPill c={c} /> },
    { key: "menu", header: <span className="sr-only">Actions</span>, width: "w-14", cell: (c) => <RowMenu label={`More for ${c.name || c.phone}`} items={menu(c)} /> },
  ];

  const empty = (
    <EmptyState title={filtered ? "No customers match" : "No customers yet"}>
      {filtered ? <Link href={clearHref} className="text-fg-brand underline-offset-4 hover:underline">Clear filters</Link> : "Everyone who orders or makes an account shows up here."}
    </EmptyState>
  );
  const chosen = customers.filter((c) => picked.has(c.phone));

  return (
    <>
      <div className="max-lg:hidden">
        <DataTable
          label="Customers"
          columns={columns}
          rows={customers}
          rowKey={(c) => c.phone}
          minWidth="min-w-220"
          onRowClick={(c) => router.push(customerHref(c.phone))}
          empty={empty}
          selection={{
            selected: picked,
            onChange: (phone, on) => setPicked((s) => { const n = new Set(s); if (on) n.add(phone); else n.delete(phone); return n; }),
            onChangeAll: (on) => setPicked(on ? new Set(customers.map((c) => c.phone)) : new Set()),
            allLabel: "Select every customer on this page",
            rowLabel: (phone) => `Select ${customers.find((c) => c.phone === phone)?.name || phone}`,
          }}
        />
      </div>

      <ul className="flex flex-col gap-3 lg:hidden">
        {customers.length === 0 && <li className="rounded-lg border border-border bg-surface px-6 py-10">{empty}</li>}
        {customers.map((c) => (
          <li key={c.phone}>
            <Link href={customerHref(c.phone)} className="flex items-center gap-3 rounded-lg border border-border bg-surface p-3 focus-visible:outline-2 focus-visible:outline-brand">
              <Avatar name={c.name || "?"} className="size-12" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-label-md">{c.name || "No name"}</span>
                <span className="block text-caption text-fg-secondary tabular-nums">{c.phone}</span>
                <span className="block truncate text-caption text-fg-secondary">
                  {c.orders ? `${c.orders} ${c.orders === 1 ? "order" : "orders"}` : "No orders yet"}
                  {c.spent ? ` · ${taka(c.spent, "en")}` : ""}
                  {c.lastOrderAt ? ` · last ${dhakaTime(c.lastOrderAt, "date")}` : ""}
                </span>
              </span>
              <AccountPill c={c} />
            </Link>
          </li>
        ))}
      </ul>

      <BulkBar
        count={picked.size}
        onClear={() => setPicked(new Set())}
        actions={[
          { label: `Export ${picked.size}`, onSelect: () => { window.location.href = `${exportHref}${exportHref.includes("?") ? "&" : "?"}phones=${chosen.map((c) => c.phone).join(",")}`; } },
          { label: "Copy numbers", onSelect: () => copy(chosen.map((c) => c.phone).join("\n"), `Copied ${chosen.length} ${chosen.length === 1 ? "number" : "numbers"}`) },
        ]}
      />
    </>
  );
}
