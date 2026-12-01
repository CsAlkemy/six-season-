import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ListFilters } from "@/components/admin/controls";
import { CustomersTable } from "@/components/admin/customers-table";
import { DownloadButton, KpiCard, PageBody, PageHeader, Pagination, Tabs } from "@/components/admin/ui";
import { listCustomers } from "@/lib/customer-list";
import { ACTIVITY, CUSTOMER_SORTS, CUSTOMER_TABS, type CustomerQuery, isRepeat, readQuery, searchCustomers, TAB_LABEL, TAB_MATCH, tabRows } from "@/lib/customer-rows";
import { districtName, DISTRICTS } from "@/lib/districts";
import { normalizePhone } from "@/lib/pricing";

export const metadata: Metadata = { title: "Customers" };

const PAGE = 20;
const DAY = 86_400_000;

/**
 * Every customer: everyone who has ordered, by mobile number, and everyone with an account. Tabs, search, filters,
 * sort and page are in the URL, like the other lists; a row opens the customer (app/admin/customers/[phone]).
 */
export default async function CustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  const query = (await searchParams) as CustomerQuery & { phone?: string };
  // Links from before the list (an order's "Account") still open the customer.
  const asked = query.phone ? normalizePhone(query.phone) : null;
  if (asked) redirect(`/admin/customers/${asked}`);

  const read = readQuery(query);
  const everyone = await listCustomers();
  const searched = searchCustomers(everyone, read);
  const rows = tabRows(searched, read);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const page = Math.min(pages, Math.max(1, Number(query.page) || 1));

  const href = (patch: Partial<CustomerQuery>, base = "/admin/customers") => {
    const next = { tab: read.tab === "all" ? undefined : read.tab, q: read.q || undefined, district: read.district, activity: read.activity, sort: read.sort === "recent" ? undefined : read.sort, ...patch };
    const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString();
    return `${base}${qs ? `?${qs}` : ""}`;
  };
  const filtered = Boolean(read.q || read.district || read.activity || read.tab !== "all");

  // The districts customers are in, in the order the checkout lists them.
  const present = new Set(everyone.map((c) => c.district).filter(Boolean));
  const districts = DISTRICTS.filter((d) => present.has(d.id)).map((d) => ({ value: d.id, label: districtName(d.id, "en") }));

  const buyers = everyone.filter((c) => c.orders - c.cancelled > 0);
  const repeat = everyone.filter(isRepeat);
  const now = Date.now();
  const fresh = everyone.filter((c) => now - Date.parse(c.since) <= 30 * DAY);
  const accounts = everyone.filter((c) => c.account !== "guest");

  return (
    <PageBody>
      <PageHeader
        title="Customers"
        description="Everyone who has ordered, by mobile number, and everyone with an account."
        actions={<DownloadButton variant="outline" href={href({ page: undefined }, "/admin/customers/export")}>Export CSV</DownloadButton>}
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <KpiCard label="Customers" value={everyone.length.toLocaleString("en-IN")} note={`${buyers.length.toLocaleString("en-IN")} have bought`} />
        <KpiCard label="Repeat buyers" value={repeat.length.toLocaleString("en-IN")} note={buyers.length ? `${Math.round((repeat.length / buyers.length) * 100)}% of buyers came back` : "Two orders or more"} />
        <KpiCard label="New in 30 days" value={fresh.length.toLocaleString("en-IN")} note="First order or account" />
        <KpiCard label="With an account" value={accounts.length.toLocaleString("en-IN")} note={`${(everyone.length - accounts.length).toLocaleString("en-IN")} order as guests`} />
      </div>
      <Tabs label="Customer type" items={CUSTOMER_TABS.map((t) => ({ href: href({ tab: t === "all" ? undefined : t, page: undefined }), label: TAB_LABEL[t], count: searched.filter(TAB_MATCH[t]).length, active: read.tab === t }))} />
      <ListFilters
        placeholder="Search by name, mobile, email, address or district"
        clearHref={read.tab === "all" ? "/admin/customers" : `/admin/customers?tab=${read.tab}`}
        filters={[
          { param: "district", label: "District", allLabel: "All districts", options: districts },
          { param: "activity", label: "Activity", allLabel: "Any time", options: Object.entries(ACTIVITY).map(([value, label]) => ({ value, label })) },
          { param: "sort", label: "Sort", fallback: "recent", options: Object.entries(CUSTOMER_SORTS).map(([value, label]) => ({ value, label })) },
        ]}
      />
      <CustomersTable customers={rows.slice((page - 1) * PAGE, page * PAGE)} filtered={filtered} clearHref="/admin/customers" exportHref={href({ page: undefined }, "/admin/customers/export")} />
      {rows.length > 0 && <Pagination page={page} pageSize={PAGE} total={rows.length} href={(n) => href({ page: String(n) })} noun={["customer", "customers"]} />}
    </PageBody>
  );
}
