"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { advanceOrder, cancelOrder, saveOrderNote } from "@/app/admin/actions";
import { taka } from "@/lib/i18n";
import { paymentIsCash, paymentName } from "@/lib/payments";
import { COURIER_NAME, FAILED_STAGES } from "@/lib/couriers/meta";
import { canCancel, itemCount, NEXT_STEP } from "@/lib/orders";
import { type StoreContact, waNumber } from "@/lib/site";
import type { Order } from "@/lib/types";

import { PrintSheets, usePrint } from "@/components/print-docs";
import { Modal, toast } from "./controls";
import { useSlipsPrinted } from "./print-flow";
import { Button, buttonClass, ContentCard, Icon } from "./ui";

/**
 * The header's buttons: print the invoice or the packing slip (which ⌘P prints too), and move the order one step on.
 * A slip printed from here is noted on the order, and a Confirmed order is offered Packing.
 */
export function OrderHeaderActions({ order, store }: { order: Order; store: StoreContact }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const after = useSlipsPrinted();
  const printer = usePrint("slip", (doc) => doc === "slip" && after.done([order]));
  const next = NEXT_STEP[order.status];
  return (
    <>
      <PrintSheets ref={printer.root} doc={printer.doc} orders={[order]} store={store} />
      {after.modal}
      <Button variant="outline" onClick={() => printer.print("invoice")}>Print invoice</Button>
      <Button variant="outline" onClick={() => printer.print("slip")}>Print slip</Button>
      {next && (
        <Button
          loading={busy}
          onClick={() =>
            start(async () => {
              const r = await advanceOrder(order.id, order.status);
              if (r.ok) toast.success(`#${order.no}: ${next.label.toLowerCase()} done`);
              else toast.error(r.error);
              router.refresh();
            })
          }
        >
          {next.label}
        </Button>
      )}
    </>
  );
}

/** "Order actions": cancel, and when it can't be, a line saying why. Cancelling asks first, in a modal. */
export function OrderActionsCard({ order }: { order: Order }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, start] = useTransition();
  const allowed = canCancel(order);
  const parcel = order.shipment && !FAILED_STAGES.includes(order.shipment.stage) ? order.shipment : null;
  const items = itemCount(order);
  const prepaid = !paymentIsCash(order.payment) && order.status !== "new";

  return (
    <>
      <ContentCard title="Order actions">
        <div className="flex flex-col gap-1.5">
          <Button variant="outline" className="w-full" disabled={!allowed} onClick={() => setOpen(true)}>Cancel order</Button>
          {!allowed && <p className="text-center text-caption text-fg-tertiary">{order.status === "cancelled" ? "Already cancelled." : "It has left the warehouse, so it can't be cancelled."}</p>}
        </div>
      </ContentCard>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={`Cancel order #${order.no}?`}
        description="It won't be packed or shipped."
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Keep order</Button>
            <Button
              loading={busy}
              onClick={() =>
                start(async () => {
                  const r = await cancelOrder(order.id, reason);
                  if (r.ok) {
                    setOpen(false);
                    toast.success(`Order #${order.no} cancelled`);
                  } else toast.error(r.error);
                  router.refresh();
                })
              }
            >
              Cancel order
            </Button>
          </>
        }
      >
        <ul className="flex list-disc flex-col gap-2 pl-5 text-body-sm text-fg-secondary">
          {order.stockTaken && <li>Its {items} {items === 1 ? "item goes" : "items go"} back on the shelf.</li>}
          {prepaid && <li>{taka(order.total, "en")} came in by {paymentName(order.payment, "en")}. Refund the customer yourself, outside this panel.</li>}
          {parcel && <li className="text-fg-error">Its {COURIER_NAME[parcel.courier].en} parcel {parcel.consignmentId} is still booked. {parcel.courier === "carrybee" ? "Cancel it on the Courier card first." : `Cancel it in the ${COURIER_NAME[parcel.courier].en} panel too.`}</li>}
          <li>The customer sees the order as cancelled in their account.</li>
        </ul>
        <div className="grid gap-2">
          <label htmlFor="cancel-reason" className="text-label-md">Reason (optional)</label>
          <input id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Customer asked to cancel" className="field" />
        </div>
      </Modal>
    </>
  );
}

/** The team's private note on the order. */
export function OrderNoteCard({ id, note }: { id: string; note: string }) {
  const router = useRouter();
  const [text, setText] = useState(note);
  const [busy, start] = useTransition();
  return (
    <ContentCard title="Internal note">
      <textarea aria-label="Internal note" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Only your team sees this" className="field" />
      <Button variant="secondary" className="w-full" loading={busy} disabled={text.trim() === note} onClick={() => start(async () => {
        const r = await saveOrderNote(id, text);
        if (r.ok) toast.success("Note saved");
        else toast.error(r.error);
        router.refresh();
      })}>Save note</Button>
    </ContentCard>
  );
}

/**
 * The customer's copy of the invoice: a page on the store (app/(store)/invoice/[id]) they can save as a PDF or print.
 * Sent on WhatsApp in their language, or the link copied to paste anywhere.
 */
export function InvoiceShareCard({ order, url }: { order: Order; /** The invoice page's full address on the live store. */ url: string }) {
  const [copied, setCopied] = useState(false);
  const text = order.lang === "bn" ? `আসসালামু আলাইকুম ${order.customer.name}, মাটির টান-এ আপনার অর্ডার #${order.no}-এর ইনভয়েস: ${url}` : `Hi ${order.customer.name}, here's the invoice for your Matir Taan order #${order.no}: ${url}`;
  const whatsapp = `https://wa.me/${waNumber(order.customer.phone)}?text=${encodeURIComponent(text)}`;
  const copy = () =>
    navigator.clipboard
      ?.writeText(url)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => toast.error("Couldn't copy."));
  return (
    <ContentCard title="Invoice for the customer" subtitle="A page they can save as a PDF or print.">
      <div className="grid grid-cols-2 gap-2">
        <a href={whatsapp} target="_blank" rel="noopener" className={buttonClass("outline", "sm")}>Send on WhatsApp</a>
        <Button variant="outline" size="sm" onClick={copy}><Icon name={copied ? "check" : "copy"} className="size-4" />{copied ? "Copied" : "Copy link"}</Button>
      </div>
      <a href={`/invoice/${order.id}`} target="_blank" rel="noopener" className="w-fit text-label-md text-fg-brand underline-offset-4 hover:underline">Open the invoice page</a>
    </ContentCard>
  );
}
