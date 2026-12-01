import { withDistrict } from "@/lib/districts";
import { taka } from "@/lib/i18n";
import { dhakaTime, paymentState } from "@/lib/orders";
import { paymentName } from "@/lib/payments";
import type { StoreContact } from "@/lib/site";
import type { Order } from "@/lib/types";

/**
 * The A4 invoice: printed by the team (components/print-docs.tsx) and shown to the customer on the store's invoice
 * page. No hooks, so it renders on the server or in the browser alike. Sized in millimetres, for paper.
 */

export const STORE_LOGO = "/logo.svg";

const LABEL = "text-[7pt] font-bold uppercase tracking-[0.08em] text-[#555]";
const money = (amount: number) => taka(amount, "en");

/** A full A4 invoice for the customer: the store, who it's billed to, every line with its price, the totals and what's still to pay. */
export function Invoice({ order, store }: { order: Order; store: StoreContact }) {
  const cancelled = order.status === "cancelled";
  // Paid once the money is in: a prepaid order once its transaction is checked, cash once the rider collects it.
  const paid = paymentState(order).tone === "ok" ? order.total : 0;
  const reach = [store.phone, store.email].filter(Boolean).join(" · ");
  return (
    <article className="flex min-h-[297mm] w-[210mm] flex-col px-[16mm] py-[14mm] text-[10pt] leading-[1.45] box-decoration-clone break-after-page last:break-after-auto">
      <div className="flex-1">
        <header className="flex items-start justify-between gap-[10mm]">
          <div className="min-w-0">
            <img src={STORE_LOGO} alt="Matir Taan" className="h-[17mm] w-auto" />
            <div className="mt-[3mm] text-[8.5pt] leading-[1.5] text-[#333]">
              {store.address && <p className="whitespace-pre-line">{store.address}</p>}
              {reach && <p className="tabular-nums">{reach}</p>}
              <p>{store.site}</p>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[24pt] font-bold leading-none tracking-[-0.01em]">Invoice</p>
            <dl className="mt-[4mm] grid grid-cols-[auto_auto] justify-end gap-x-[5mm] gap-y-[0.8mm] text-[9pt]">
              <dt className="text-[#555]">Invoice no.</dt>
              <dd className="font-semibold tabular-nums">{order.no}</dd>
              <dt className="text-[#555]">Date</dt>
              <dd className="font-semibold">{dhakaTime(order.createdAt, "date")}</dd>
              <dt className="text-[#555]">Payment</dt>
              <dd className="font-semibold">{paymentName(order.payment, "en")}</dd>
              {order.payment.trxId && (
                <>
                  <dt className="text-[#555]">Transaction ID</dt>
                  <dd className="font-semibold tabular-nums">{order.payment.trxId}</dd>
                </>
              )}
            </dl>
            {cancelled && <p className="mt-[3mm] inline-block border-[0.5mm] border-[#000] px-[3mm] py-[1mm] font-bold tracking-[0.08em] uppercase">Cancelled</p>}
          </div>
        </header>

        <section className="mt-[7mm] grid grid-cols-2 gap-[10mm] border-y-[0.3mm] border-[#000] py-[4mm]">
          <div className="min-w-0">
            <p className={LABEL}>Billed to</p>
            <p className="text-[11pt] font-bold">{order.customer.name}</p>
            <p className="tabular-nums">{order.customer.phone}</p>
          </div>
          <div className="min-w-0">
            <p className={LABEL}>Deliver to</p>
            <p className="whitespace-pre-line">{withDistrict(order.customer.address, order.district, order.lang)}</p>
            <p className="text-[#555]">{order.zone.name}</p>
          </div>
        </section>

        <table className="mt-[6mm] w-full border-collapse text-left">
          <thead>
            <tr className="border-b-[0.3mm] border-[#000] text-[8pt] tracking-[0.04em] text-[#555] uppercase">
              <th className="w-[8mm] py-[2mm] font-semibold">#</th>
              <th className="py-[2mm] font-semibold">Item</th>
              <th className="w-[16mm] py-[2mm] text-right font-semibold">Qty</th>
              <th className="w-[26mm] py-[2mm] text-right font-semibold">Price</th>
              <th className="w-[28mm] py-[2mm] text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item, i) => (
              <tr key={`${item.productId}:${item.variantId ?? i}`} className="break-inside-avoid border-b-[0.2mm] border-[#c8c8c8] align-top">
                <td className="py-[2mm] text-[#555] tabular-nums">{i + 1}</td>
                <td className="py-[2mm] pr-[4mm]"><span className="font-semibold">{item.name}</span> <span className="text-[#555]">· {item.unit}</span></td>
                <td className="py-[2mm] text-right tabular-nums">{item.qty}</td>
                <td className="py-[2mm] text-right tabular-nums">{money(item.price)}</td>
                <td className="py-[2mm] text-right font-semibold tabular-nums">{money(item.price * item.qty)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="mt-[5mm] ml-auto grid w-[82mm] break-inside-avoid grid-cols-[1fr_auto] gap-y-[1.5mm] tabular-nums">
          <Sum label="Subtotal" value={money(order.subtotal)} />
          {order.discount ? <Sum label="Discount" value={`−${money(order.discount)}`} /> : null}
          <Sum label={`Delivery · ${order.zone.name}`} value={order.deliveryFee ? money(order.deliveryFee) : "Free"} />
          <dt className="mt-[1mm] border-t-[0.3mm] border-[#000] pt-[2mm] text-[12pt] font-bold">Total</dt>
          <dd className="mt-[1mm] border-t-[0.3mm] border-[#000] pt-[2mm] pl-[6mm] text-right text-[12pt] font-bold">{money(order.total)}</dd>
          {!cancelled && (
            <>
              <Sum label="Paid" value={money(paid)} />
              <dt className="font-bold">Amount due</dt>
              <dd className="pl-[6mm] text-right font-bold">{money(order.total - paid)}</dd>
            </>
          )}
        </dl>

        {order.customer.note && <p className="mt-[7mm] break-inside-avoid text-[9pt]"><span className="font-semibold">Note: </span>{order.customer.note}</p>}
      </div>

      <footer className="mt-[10mm] break-inside-avoid border-t-[0.2mm] border-[#c8c8c8] pt-[4mm] text-center text-[8.5pt] text-[#555]">
        <p className="text-[10pt] font-semibold text-[#000]">Thank you for shopping with Matir Taan.</p>
        <p>Questions about this order? {reach ? `${reach} · ` : ""}{store.site}</p>
      </footer>
    </article>
  );
}

function Sum({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-[#333]">{label}</dt>
      <dd className="pl-[6mm] text-right">{value}</dd>
    </>
  );
}
