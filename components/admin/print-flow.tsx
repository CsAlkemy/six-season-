"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { markSlipsPrinted, startPacking } from "@/app/admin/actions";
import { PrintSheets, usePrint } from "@/components/print-docs";
import type { StoreContact } from "@/lib/site";
import type { Order } from "@/lib/types";

import { Modal, toast } from "./controls";
import { Button, Icon } from "./ui";

type Picked = Pick<Order, "id" | "no">;

/**
 * What follows printing slips: each order is noted as printed (the list shows which still need one), and when some
 * were Confirmed, a question: move them on to Packing? Render `modal` once; call `done` with the orders that printed.
 */
export function useSlipsPrinted() {
  const router = useRouter();
  const [ask, setAsk] = useState<Picked[]>([]);
  const [busy, start] = useTransition();

  const done = async (orders: Order[]) => {
    if (!orders.length) return;
    // Noted first, so moving them on next can't overwrite it.
    const r = await markSlipsPrinted(orders.map((o) => o.id));
    if (!r.ok) toast.error(`Couldn't note the slips as printed: ${r.error}`);
    router.refresh();
    const confirmed = orders.filter((o) => o.status === "confirmed").map(({ id, no }) => ({ id, no }));
    if (confirmed.length) setAsk(confirmed);
  };

  const n = ask.length;
  const modal = (
    <Modal
      open={n > 0}
      onOpenChange={(open) => !open && !busy && setAsk([])}
      dismissible={!busy}
      title={n === 1 ? `Start packing #${ask[0]!.no}?` : `Start packing ${n} orders?`}
      description={n === 1 ? "Its slip is printed. Packing tells the team it's being put together." : "Their slips are printed. Packing tells the team they're being put together."}
      footer={
        <>
          <Button variant="outline" disabled={busy} onClick={() => setAsk([])}>Not now</Button>
          <Button
            loading={busy}
            onClick={() =>
              start(async () => {
                const r = await startPacking(ask.map((o) => o.id));
                if (r.ok) {
                  toast.success(r.moved === 1 ? "1 order is now packing" : `${r.moved} orders are now packing`);
                  setAsk([]);
                } else toast.error(r.error);
                router.refresh();
              })
            }
          >
            Move to Packing
          </Button>
        </>
      }
    >
      {n > 1 && <p className="text-body-sm text-fg-secondary">{ask.map((o) => `#${o.no}`).join(", ")}</p>}
    </Modal>
  );
  return { done, modal };
}

/**
 * "Print 5 new slips" on the orders list: every Confirmed or Packing order whose slip hasn't been printed, oldest
 * first, three to an A4 page, whatever page of the list is showing.
 */
export function PrintNewSlips({ orders, store }: { orders: Order[]; store: StoreContact }) {
  const after = useSlipsPrinted();
  const printer = usePrint(null, (doc) => doc === "slip" && after.done(orders));
  const n = orders.length;
  // Once they're noted the list refreshes with none left, so the button goes; the packing question stays meanwhile.
  return (
    <>
      <PrintSheets ref={printer.root} doc={printer.doc} orders={orders} store={store} />
      {n > 0 && (
        <Button variant="outline" onClick={() => printer.print("slip")}>
          <Icon name="printer" />
          Print {n} new {n === 1 ? "slip" : "slips"}
        </Button>
      )}
      {after.modal}
    </>
  );
}
