import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CustomerReset } from "@/components/admin/customer-reset";
import { buttonClass, Callout, ContentCard, Icon, KpiCard, Labelled, LinkButton, OrderPill, PageBody, PageHeader, StatusPill, Table, TableMessage, Td, Th } from "@/components/admin/ui";
import { customerWithOrders } from "@/lib/customer-list";
import { ACCOUNT_LABEL } from "@/lib/customer-rows";
import { isAccount, loadCustomer, numberProven } from "@/lib/customers";
import { districtName } from "@/lib/districts";
import { taka } from "@/lib/i18n";
import { dhakaTime, itemCount } from "@/lib/orders";
import { paymentName } from "@/lib/payments";
import { normalizePhone } from "@/lib/pricing";
import { waNumber } from "@/lib/site";

export const metadata: Metadata = { title: "Customer" };

/**
 * One customer by their mobile number: what they've ordered and spent, their details, every order placed with the
 * number, and a password reset link to send them on WhatsApp. A number the store has never seen opens too, so a reset
 * link can start an account for someone who asks.
 */
export default async function CustomerPage({ params }: PageProps<"/admin/customers/[phone]">) {
  const phone = normalizePhone(decodeURIComponent((await params).phone));
  if (!phone) notFound();
  const customer = await loadCustomer(phone).catch(() => null);
  const found = await customerWithOrders(phone, customer);
  const row = found?.row;
  const orders = found?.orders ?? [];
  const account = isAccount(customer);
  const locked = (customer?.lockedUntil ?? 0) > Date.now();
  const name = row?.name || customer?.name || "";
  const average = row?.delivered ? Math.round(row.spent / row.delivered) : 0;

  return (
    <PageBody>
      <PageHeader
        crumbs={[{ label: "Customers", href: "/admin/customers" }, { label: name || phone }]}
        title={name || phone}
        description={[phone, districtName(row?.district, "en")].filter(Boolean).join(" · ")}
        actions={
          <>
            <a href={`https://wa.me/${waNumber(phone)}`} target="_blank" rel="noopener" className={buttonClass("outline")}><Icon name="external" />WhatsApp</a>
            <LinkButton href={`/admin/orders/new?phone=${phone}`}>+ New order</LinkButton>
          </>
        }
      />

      {!found && <Callout>The store has no orders or account for {phone}. A reset link below starts an account for them.</Callout>}

      {row && (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <KpiCard label="Orders" value={row.orders} note={[row.delivered && `${row.delivered} delivered`, row.cancelled && `${row.cancelled} cancelled`].filter(Boolean).join(" · ") || "None yet"} />
          <KpiCard label="Spent" value={taka(row.spent, "en")} note="Delivered orders" />
          <KpiCard label="Average order" value={average ? taka(average, "en") : "—"} note="Delivered orders" />
          <KpiCard label="Last order" value={row.lastOrderAt ? dhakaTime(row.lastOrderAt, "date") : "—"} note={row.lastOrderNo ? `#${row.lastOrderNo}` : "No orders yet"} />
        </div>
      )}

      <div className="flex items-start gap-4 max-lg:flex-col">
        <ContentCard
          title="Details"
          className="min-w-0 flex-1 max-lg:w-full"
          action={<StatusPill tone={locked ? "failed" : row?.account === "proven" ? "success" : account ? "pending" : "neutral"}>{locked ? "Locked" : row ? ACCOUNT_LABEL[row.account] : "Unknown"}</StatusPill>}
        >
          <dl className="grid gap-4 sm:grid-cols-2">
            <Labelled label="Mobile">{phone}</Labelled>
            <Labelled label="Email">{customer?.email || "—"}</Labelled>
            <Labelled label="District">{districtName(row?.district, "en") || "—"}</Labelled>
            <Labelled label="Customer since">{row ? dhakaTime(row.since, "date") : "—"}</Labelled>
            <div className="sm:col-span-2">
              <Labelled label="Latest address">{row?.address || "—"}</Labelled>
            </div>
          </dl>
          {row && !account && <p className="text-body-sm text-fg-secondary">They order as a guest; only the details from their orders are saved. A reset link starts an account for them.</p>}
          {account && !numberProven(customer) && <p className="text-body-sm text-fg-secondary">Made without an SMS code, so their account shows only the orders placed while signed in to it, or proven by order number. A reset link sent to this number proves it.</p>}
          {locked && <Callout tone="error">Locked after too many wrong passwords until {dhakaTime(new Date(customer!.lockedUntil!).toISOString())}. A reset unlocks it.</Callout>}
        </ContentCard>
        <div className="w-100 shrink-0 max-lg:w-full">
          <CustomerReset phone={phone} hasAccount={account} />
        </div>
      </div>

      <ContentCard flush title={`Orders${orders.length ? ` (${orders.length})` : ""}`} action={orders.length > 0 && <Link href={`/admin/orders?q=${phone}`} className="text-label-md text-fg-brand underline-offset-4 hover:underline">Open in Orders</Link>}>
        <Table bare minWidth="min-w-160" widths={["", "w-40", "w-20", "w-28", "w-40", "w-32"]} head={<><Th>Order</Th><Th>Date</Th><Th>Items</Th><Th>Total</Th><Th>Payment</Th><Th>Status</Th></>}>
          {orders.length === 0 ? (
            <TableMessage colSpan={6}><span className="text-body-sm text-fg-secondary">No orders with this number yet.</span></TableMessage>
          ) : (
            orders.map((o) => (
              <tr key={o.id} className="border-b border-border last:border-b-0">
                <Td><Link href={`/admin/orders/${o.id}`} className="text-label-md text-fg-brand underline-offset-4 hover:underline">#{o.no}</Link></Td>
                <Td className="text-fg-secondary">{dhakaTime(o.createdAt)}</Td>
                <Td className="tabular-nums">{itemCount(o)}</Td>
                <Td className="text-label-md tabular-nums">{taka(o.total, "en")}</Td>
                <Td className="truncate text-fg-secondary">{paymentName(o.payment, "en")}</Td>
                <Td><OrderPill status={o.status} /></Td>
              </tr>
            ))
          )}
        </Table>
      </ContentCard>
    </PageBody>
  );
}
