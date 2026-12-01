import type { Metadata } from "next";

import { ListFilters } from "@/components/admin/controls";
import { FeedbackHeaderActions, type FeedbackRow, type FeedbackStatus, FeedbackTable } from "@/components/admin/feedback-table";
import { Callout, PageBody, PageHeader, Pagination, Tabs } from "@/components/admin/ui";
import { loadSettings } from "@/lib/data";
import { checkOrder, listFeedback } from "@/lib/feedback";
import { absolute } from "@/lib/site";
import { MAX_TESTIMONIALS } from "@/lib/testimonials";

export const metadata: Metadata = { title: "Feedback" };

const PAGE = 20;
const TABS = ["all", "waiting", "showing", "hidden"] as const;
const LABEL = { all: "All", waiting: "Waiting for review", showing: "Showing", hidden: "Hidden" } as const;
const KINDS = { text: "Written", video: "Video" } as const;
const ORDERS = { found: "Order found", missing: "Order not found", none: "No order number" } as const;
const SORTS = { carousel: "Waiting, then carousel order", newest: "Newest first", oldest: "Oldest first", name: "Name, A–Z" } as const;

type Query = { tab?: string; q?: string; kind?: string; order?: string; sort?: string; page?: string };
const pick = <T extends string>(options: Record<T, string>, value: string | undefined) => (Object.keys(options) as T[]).find((k) => k === value);

const orderState = (row: FeedbackRow): keyof typeof ORDERS | null => (!row.orderNo ? "none" : row.order?.found ? "found" : row.order ? "missing" : null);

const SORT: Record<keyof typeof SORTS, (a: FeedbackRow, b: FeedbackRow) => number> = {
  // What needs the admin first, newest at the top, then the carousel as the home page shows it.
  carousel: (a, b) => (a.place ?? -1) - (b.place ?? -1) || (b.receivedAt ?? "").localeCompare(a.receivedAt ?? ""),
  newest: (a, b) => (b.receivedAt ?? "").localeCompare(a.receivedAt ?? ""),
  oldest: (a, b) => (a.receivedAt ?? "9").localeCompare(b.receivedAt ?? "9"),
  name: (a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
};

/**
 * Customer feedback in one table: what customers sent from the public page (/feedback) waiting for approval, each with
 * the order they named looked up, and the cards in the home page's carousel, showing or hidden, in their places.
 * Tabs, search, filters, sort and page are in the URL, like the other lists.
 */
export default async function FeedbackAdminPage({ searchParams }: PageProps<"/admin/feedback">) {
  const query = (await searchParams) as Query;
  const tab = TABS.find((t) => t === query.tab) ?? "all";
  const kind = pick(KINDS, query.kind);
  const order = pick(ORDERS, query.order);
  const sort = pick(SORTS, query.sort) ?? "carousel";
  const q = (query.q ?? "").trim().slice(0, 80).toLowerCase();

  const [submissions, settings] = await Promise.all([listFeedback().catch(() => []), loadSettings()]);
  const cards = settings.home.testimonials;
  const all: FeedbackRow[] = await Promise.all([
    ...submissions.map(async (f): Promise<FeedbackRow> => ({
      key: `waiting:${f.id}`, id: f.id, status: "waiting", place: null, kind: f.kind, name: f.name, role: f.role, avatar: f.avatar, text: f.text, video: f.video, poster: f.poster,
      orderNo: f.orderNo, order: await checkOrder(f.orderNo), receivedAt: f.createdAt,
    })),
    ...cards.map(async (t, i): Promise<FeedbackRow> => ({
      key: `card:${t.id}`, id: t.id, status: t.enabled ? "showing" : "hidden", place: i, kind: t.kind, name: t.name, role: t.role, avatar: t.avatar, text: t.text, video: t.video, poster: t.poster,
      orderNo: t.orderNo ?? "", order: await checkOrder(t.orderNo ?? ""), receivedAt: t.receivedAt ?? null,
    })),
  ]);

  const searched = all.filter(
    (row) => (!q || [row.name, row.role, row.text, row.orderNo].some((v) => v.toLowerCase().includes(q))) && (!kind || row.kind === kind) && (!order || orderState(row) === order),
  );
  const inTab = (t: (typeof TABS)[number]) => (row: FeedbackRow) => t === "all" || row.status === (t as FeedbackStatus);
  const rows = searched.filter(inTab(tab)).sort(SORT[sort]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const page = Math.min(pages, Math.max(1, Number(query.page) || 1));

  const href = (patch: Partial<Query>) => {
    const next = { tab: tab === "all" ? undefined : tab, q: q || undefined, kind, order, sort: sort === "carousel" ? undefined : sort, ...patch };
    const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString();
    return `/admin/feedback${qs ? `?${qs}` : ""}`;
  };
  const filtered = Boolean(q || kind || order || tab !== "all");
  const link = absolute("/feedback");
  const full = cards.length >= MAX_TESTIMONIALS;

  return (
    <PageBody>
      <PageHeader
        title="Feedback"
        description={`Customers send it from ${link.replace(/^https?:\/\//, "")}. Approved feedback shows in the home page's carousel, in the order set here.`}
        actions={<FeedbackHeaderActions link={link} full={full} />}
      />
      {full && <Callout tone="error">The carousel is full ({MAX_TESTIMONIALS} cards). Delete some to approve or add more.</Callout>}
      <Tabs label="Feedback status" items={TABS.map((t) => ({ href: href({ tab: t === "all" ? undefined : t, page: undefined }), label: LABEL[t], count: searched.filter(inTab(t)).length, active: tab === t }))} />
      <ListFilters
        placeholder="Search by name, profession, words or order number"
        clearHref={tab === "all" ? "/admin/feedback" : `/admin/feedback?tab=${tab}`}
        filters={[
          { param: "kind", label: "Type", allLabel: "All types", options: Object.entries(KINDS).map(([value, label]) => ({ value, label })) },
          { param: "order", label: "Order", allLabel: "Any order", options: Object.entries(ORDERS).map(([value, label]) => ({ value, label })) },
          { param: "sort", label: "Sort", fallback: "carousel", options: Object.entries(SORTS).map(([value, label]) => ({ value, label })) },
        ]}
      />
      <FeedbackTable
        rows={rows.slice((page - 1) * PAGE, page * PAGE)}
        cards={cards.length}
        // Up and down step past the card beside it, so only where every card is listed in order.
        reorder={sort === "carousel" && !q && !kind && !order && tab === "all"}
        filtered={filtered}
        clearHref="/admin/feedback"
      />
      {rows.length > 0 && <Pagination page={page} pageSize={PAGE} total={rows.length} href={(n) => href({ page: String(n) })} noun={["feedback", "feedback"]} />}
    </PageBody>
  );
}
