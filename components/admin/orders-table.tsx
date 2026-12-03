"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { advanceOrder, advanceOrders, deleteOrders, refreshParcels } from "@/app/admin/actions";
import { COURIER_NAME, STAGE_LABEL, STAGE_TONE } from "@/lib/couriers/meta";
import { taka } from "@/lib/i18n";
import { paymentName } from "@/lib/payments";
import { dhakaTime, itemCount, NEXT_STEP, parcelPending, paymentState, STATUS_LABEL, STATUS_TONE, stockBackOnDelete } from "@/lib/orders";
import type { StoreContact } from "@/lib/site";
import type { Order } from "@/lib/types";

import { PrintSheets, usePrint } from "@/components/print-docs";
import { BulkBar, Checkbox, CopyButton, DataTable, Menu, Modal, toast, type Column } from "./controls";
import { useSlipsPrinted } from "./print-flow";
import { Button, cn, EmptyState, Icon, OrderPill, StatusPill } from "./ui";

const PAY_TONE = { ok: "text-fg-success", wait: "text-fg-accent", off: "text-fg-tertiary" } as const;

/** "Slip printed" under an order still being got ready, so the team sees which parcels still need one. */
const slipNote = (order: Order) => (order.slipPrintedAt && (order.status === "new" || order.status === "confirmed" || order.status === "packing") ? `Slip printed ${dhakaTime(order.slipPrintedAt)}` : null);

/** The status pill; with a next step it opens a menu holding it, so status changes right in the table. */
function StatusCell({ order, onMove, busy }: { order: Order; onMove: (order: Order) => void; busy: boolean }) {
  const next = NEXT_STEP[order.status];
  if (!next) return <OrderPill status={order.status} className="px-3.5 py-1.5 text-label-md" />;
  return (
    <Menu
      align="start"
      items={[{ label: next.label, disabled: busy, onSelect: () => onMove(order) }]}
      trigger={
        <button type="button" aria-label={`Order #${order.no} is ${STATUS_LABEL[order.status]}. Change status`} className={cn("group/status rounded-full transition-shadow hover:shadow-[0_0_0_2px_var(--color-border-strong)] focus-visible:outline-2 focus-visible:outline-brand data-[state=open]:shadow-[0_0_0_2px_var(--color-border-strong)]", busy && "opacity-60")}>
          <StatusPill tone={STATUS_TONE[order.status]} className="px-3.5 py-1.5 pr-2.5 text-label-md">
            {STATUS_LABEL[order.status]}
            <Icon name="chevronDown" className="size-4" />
          </StatusPill>
        </button>
      }
    />
  );
}

/**
 * The orders list: a table from lg up (row click opens the order) and cards below, both with ticks, so orders move
 * on, print and export together on a phone too.
 */
export function OrdersTable({ orders, filtered, clearHref, store }: { orders: Order[]; filtered: boolean; clearHref: string; store: StoreContact }) {
  const router = useRouter();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, start] = useTransition();
  const after = useSlipsPrinted();
  const printer = usePrint(null, (doc) => doc === "slip" && after.done(chosen));
  const pick = (id: string, on: boolean) => setPicked((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });
  const pickAll = (on: boolean) => setPicked(on ? new Set(orders.map((o) => o.id)) : new Set());
  const pickedHere = orders.filter((o) => picked.has(o.id)).length;

  const run = (job: () => Promise<{ ok: true } | { ok: false; error: string }>, done?: string) =>
    start(async () => {
      const r = await job();
      if (r.ok) {
        setPicked(new Set());
        if (done) toast.success(done);
      } else toast.error(r.error);
      router.refresh();
    });

  const move = (order: Order) => run(() => advanceOrder(order.id, order.status), `#${order.no} is now ${STATUS_LABEL[NEXT_STEP[order.status]!.to].toLowerCase()}`);
  const movable = orders.filter((o) => picked.has(o.id) && NEXT_STEP[o.status]);
  const chosen = orders.filter((o) => picked.has(o.id));

  // Deleting asks first, in a modal that says what goes with them; orders with a parcel on the move are held back.
  const deletable = chosen.filter((o) => !parcelPending(o));
  const held = chosen.length - deletable.length;
  const restock = deletable.filter(stockBackOnDelete).reduce((n, o) => n + itemCount(o), 0);
  const ordersWord = (n: number) => `${n} ${n === 1 ? "order" : "orders"}`;
  const remove = () =>
    start(async () => {
      const r = await deleteOrders(deletable.map((o) => o.id));
      if (r.ok) {
        setConfirmingDelete(false);
        setPicked(new Set());
        toast.success(`${ordersWord(r.deleted)} deleted${r.kept ? `; ${r.kept} kept, as ${r.kept === 1 ? "its" : "their"} courier parcel is on the move` : ""}`);
      } else toast.error(r.error);
      router.refresh();
    });

  const columns: Column<Order>[] = [
    {
      key: "order", header: "Order", width: "w-36",
      cell: (o) => (
        <span className="group/copy flex items-center gap-1.5">
          <Link href={`/admin/orders/${o.id}`} className="text-label-md text-fg-brand underline-offset-4 hover:underline">#{o.no}</Link>
          <CopyButton text={o.no} label={`Copy order number ${o.no}`} />
        </span>
      ),
    },
    { key: "date", header: "Date", width: "w-40", cell: (o) => dhakaTime(o.createdAt) },
    { key: "customer", header: "Customer", cell: (o) => <><p className="truncate text-label-md text-fg-primary">{o.customer.name}</p><p className="truncate text-caption text-fg-secondary">{o.zone.name}</p></> },
    { key: "items", header: "Items", width: "w-18", cell: (o) => itemCount(o) },
    { key: "total", header: "Total", width: "w-28", cell: (o) => taka(o.total, "en") },
    { key: "payment", header: "Payment", width: "w-36", cell: (o) => { const pay = paymentState(o); return <><p>{paymentName(o.payment, "en")}</p><p className={cn("text-caption", PAY_TONE[pay.tone])}>{pay.label}</p></>; } },
    { key: "status", header: "Status", width: "w-44", cell: (o) => { const slip = slipNote(o); return <div className="flex flex-col items-start gap-1"><StatusCell order={o} onMove={move} busy={busy} />{slip && <span className="flex items-center gap-1 text-caption text-fg-tertiary"><Icon name="printer" className="size-3.5" />{slip}</span>}</div>; } },
    { key: "courier", header: "Courier", width: "w-40", cell: (o) => (o.shipment ? <><p className="truncate">{COURIER_NAME[o.shipment.courier].en}</p><StatusPill tone={STAGE_TONE[o.shipment.stage]} className="mt-1 px-2 py-0.5">{STAGE_LABEL[o.shipment.stage]}</StatusPill></> : <span className="text-fg-tertiary">—</span>) },
  ];

  const empty = (
    <EmptyState title={filtered ? "No orders match these filters" : "No orders yet"}>
      {filtered ? <Link href={clearHref} className="text-fg-brand underline-offset-4 hover:underline">Clear filters</Link> : <>They show up here the moment someone checks out, or <Link href="/admin/orders/new" className="text-fg-brand underline-offset-4 hover:underline">create one yourself</Link>.</>}
    </EmptyState>
  );

  return (
    <>
      <PrintSheets ref={printer.root} doc={printer.doc} orders={chosen} store={store} />
      <div className="max-lg:hidden">
        <DataTable
          label="Orders"
          columns={columns}
          rows={orders}
          rowKey={(o) => o.id}
          minWidth="min-w-250"
          busy={busy}
          onRowClick={(o) => router.push(`/admin/orders/${o.id}`)}
          empty={empty}
          selection={{
            selected: picked,
            onChange: pick,
            onChangeAll: pickAll,
            allLabel: "Select every order on this page",
            rowLabel: (id) => `Select order #${orders.find((o) => o.id === id)?.no ?? id}`,
          }}
        />
      </div>

      <div className="flex flex-col gap-3 lg:hidden">
        {orders.length > 0 && (
          <label className="flex min-h-11 w-fit items-center gap-3 px-4 text-label-md text-fg-secondary">
            <Checkbox checked={pickedHere > 0 && pickedHere === orders.length} indeterminate={pickedHere > 0 && pickedHere < orders.length} onChange={(e) => pickAll(e.target.checked)} />
            Select all {orders.length} on this page
          </label>
        )}
        <ul className="flex flex-col gap-3">
          {orders.length === 0 && <li className="rounded-lg border border-border bg-surface px-6 py-10">{empty}</li>}
          {orders.map((o) => {
            const on = picked.has(o.id);
            const slip = slipNote(o);
            return (
              <li key={o.id} className="relative">
                {/* A thumb-wide strip down the card's left edge ticks it; the rest of the card opens the order. */}
                <label className="absolute inset-y-0 left-0 z-1 grid w-13 cursor-pointer place-items-center">
                  <Checkbox checked={on} aria-label={`Select order #${o.no}`} onChange={(e) => pick(o.id, e.target.checked)} />
                </label>
                <Link href={`/admin/orders/${o.id}`} className={cn("flex flex-col gap-2 rounded-lg border bg-surface py-4 pr-4 pl-13 focus-visible:outline-2 focus-visible:outline-brand", on ? "border-brand ring-2 ring-brand-soft" : "border-border")}>
                  <span className="flex items-center justify-between gap-3"><span className="text-label-md text-fg-brand">#{o.no}</span><OrderPill status={o.status} /></span>
                  <span className="flex items-end justify-between gap-3">
                    <span className="min-w-0"><span className="block truncate text-label-md text-fg-primary">{o.customer.name}</span><span className="block truncate text-caption text-fg-secondary">{o.zone.name} · {dhakaTime(o.createdAt)}</span></span>
                    <span className="shrink-0 text-label-md text-fg-primary">{taka(o.total, "en")}</span>
                  </span>
                  {(o.shipment || slip) && <span className="text-caption text-fg-secondary">{[o.shipment && `${COURIER_NAME[o.shipment.courier].en} · ${STAGE_LABEL[o.shipment.stage]}`, slip].filter(Boolean).join(" · ")}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      <BulkBar
        count={picked.size}
        busy={busy}
        onClear={() => setPicked(new Set())}
        actions={[
          { label: movable.length ? `Move ${movable.length} one step on` : "Nothing to move on", disabled: movable.length === 0, onSelect: () => run(() => advanceOrders(movable.map((o) => o.id)), `${movable.length} ${movable.length === 1 ? "order" : "orders"} moved on`) },
          { label: `Print ${chosen.length} ${chosen.length === 1 ? "slip" : "slips"}`, onSelect: () => printer.print("slip") },
          { label: `Print ${chosen.length} ${chosen.length === 1 ? "invoice" : "invoices"}`, onSelect: () => printer.print("invoice") },
          { label: `Export ${picked.size}`, onSelect: () => { window.location.href = `/admin/orders/export?nos=${chosen.map((o) => o.no).join(",")}`; } },
          { label: `Delete ${chosen.length}`, disabled: chosen.length === 0, onSelect: () => setConfirmingDelete(true) },
        ]}
      />
      <Modal
        open={confirmingDelete}
        onOpenChange={setConfirmingDelete}
        dismissible={!busy}
        title={`Delete ${ordersWord(deletable.length)}?`}
        description="This can't be undone. To stop an order but keep its record, cancel it instead."
        footer={
          <>
            <Button variant="outline" disabled={busy} onClick={() => setConfirmingDelete(false)}>Keep them</Button>
            <Button loading={busy} disabled={deletable.length === 0} onClick={remove}>Delete {ordersWord(deletable.length)}</Button>
          </>
        }
      >
        <ul className="flex list-disc flex-col gap-2 pl-5 text-body-sm text-fg-secondary">
          {deletable.length > 0 && <li>{deletable.length === 1 ? `#${deletable[0]!.no} leaves` : "They leave"} this list, the dashboard's figures and the customer's account.</li>}
          {restock > 0 && <li>{restock} {restock === 1 ? "item goes" : "items go"} back in stock, from the orders that hadn't shipped.</li>}
          {held > 0 && <li className="text-fg-error">{ordersWord(held)} {held === 1 ? "has a courier parcel" : "have courier parcels"} still on the move, so {held === 1 ? "it stays" : "they stay"}. Cancel the parcel first.</li>}
        </ul>
      </Modal>
      {after.modal}
    </>
  );
}

/** Asks the couriers about every parcel still on its way: for when webhooks aren't set up, or missed something. */
export function RefreshParcelsButton() {
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <Button
      variant="outline"
      loading={busy}
      onClick={() =>
        start(async () => {
          const r = await refreshParcels();
          if (!r.ok) return toast.error(r.error);
          if (!r.checked) toast.info("No parcels on their way right now");
          else toast[r.failed ? "error" : "success"](`${r.checked} parcels checked, ${r.changed} changed${r.failed ? `, ${r.failed} couldn't be checked` : ""}${r.more ? ". Press again for the rest." : ""}`);
          router.refresh();
        })
      }
    >
      Refresh courier statuses
    </Button>
  );
}
