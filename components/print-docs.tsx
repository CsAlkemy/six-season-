"use client";

import { useEffect, useRef, useState, type Ref } from "react";
import { createPortal } from "react-dom";

import { COURIER_NAME, isActive } from "@/lib/couriers/meta";
import { withDistrict } from "@/lib/districts";
import { taka } from "@/lib/i18n";
import { dhakaTime, itemCount } from "@/lib/orders";
import { paymentIsCash, paymentName } from "@/lib/payments";
import type { StoreContact } from "@/lib/site";
import type { Order } from "@/lib/types";

import { Barcode } from "./barcode";
import { Invoice, STORE_LOGO as LOGO } from "./invoice";

/** An A4 invoice per order, or packing slips three to a page. */
export type PrintDoc = "invoice" | "slip";

/**
 * A slip is 210 × 99 mm, the standard label on a three-to-a-sheet A4 page: three fill a page edge to edge, to cut
 * apart on the dashed lines or print straight onto 3-up label sheets.
 */
const SLIPS_PER_PAGE = 3;
/** Item lines a slip has room for (two columns of three); past that, the last line says how many more. */
const SLIP_LINES = 6;

/** The slip's box headings: black, as a thermal label prints them. */
const SLIP_LABEL = "text-[6.5pt] font-bold uppercase tracking-[0.1em] text-[#000]";
const money = (amount: number) => taka(amount, "en");

/**
 * Printing from a button: `print(doc)` puts that document on the page, waits for its logo and fonts, and opens the
 * print dialog. Afterwards the page goes back to `rest` (the order page keeps its slip there, so ⌘P prints the slip)
 * and `onPrinted` hears which document went. Browsers say the dialog closed, not whether it printed.
 */
export function usePrint(rest: PrintDoc | null = null, onPrinted?: (doc: PrintDoc) => void) {
  const [job, setJob] = useState<{ doc: PrintDoc | null; n: number }>({ doc: rest, n: 0 });
  const root = useRef<HTMLDivElement>(null);
  const after = useRef(onPrinted);
  useEffect(() => {
    after.current = onPrinted;
  });
  useEffect(() => {
    const doc = job.doc;
    if (!job.n || !doc) return;
    let live = true;
    const back = () => {
      setJob((j) => ({ ...j, doc: rest }));
      after.current?.(doc);
    };
    ready(root.current).then(() => {
      if (!live) return;
      window.addEventListener("afterprint", back, { once: true });
      window.print();
    });
    return () => {
      live = false;
      window.removeEventListener("afterprint", back);
    };
  }, [job.n, rest]);
  return { doc: job.doc, root, print: (doc: PrintDoc) => setJob((j) => ({ doc, n: j.n + 1 })) };
}

/** Waits (up to a few seconds) for what a hidden sheet hasn't needed yet: the logo, and fonts for its text, such as Bangla names and the ৳ sign. */
async function ready(root: HTMLElement | null) {
  if (!root) return;
  const family = getComputedStyle(root).fontFamily;
  const text = root.textContent ?? "";
  const loads = Promise.all([
    ...["400", "600", "700"].map((weight) => document.fonts.load(`${weight} 12px ${family}`, text).catch(() => [])),
    ...Array.from(root.querySelectorAll("img"), (img) => img.decode().catch(() => {})),
  ]);
  await Promise.race([loads, new Promise((done) => setTimeout(done, 3000))]);
}

/**
 * The invoices or packing slips for some orders: portalled into <body>, hidden on screen, and the only thing a print
 * shows (globals.css). The page is A4 with no margin, so browsers add no header or footer of their own; every sheet
 * keeps its own margin inside instead, clear of the 3–5 mm at the paper's edge that printers can't reach.
 */
export function PrintSheets({ doc, orders, store, ref }: { doc: PrintDoc | null; orders: Order[]; store: StoreContact; ref?: Ref<HTMLDivElement> }) {
  const [body, setBody] = useState<HTMLElement | null>(null);
  useEffect(() => setBody(document.body), []);
  if (!body || !doc || orders.length === 0) return null;
  const pages = Array.from({ length: Math.ceil(orders.length / SLIPS_PER_PAGE) }, (_, i) => orders.slice(i * SLIPS_PER_PAGE, (i + 1) * SLIPS_PER_PAGE));
  return createPortal(
    <div ref={ref} data-print-root className="hidden bg-[#fff] text-[#000] [print-color-adjust:exact] print:block">
      <style>{"@page { size: A4; margin: 0; }"}</style>
      {doc === "invoice"
        ? orders.map((order) => <Invoice key={order.id} order={order} store={store} />)
        : pages.map((three) => (
            <div key={three[0]!.id} className="h-[297mm] w-[210mm] overflow-hidden break-after-page last:break-after-auto">
              {three.map((order) => <Slip key={order.id} order={order} store={store} />)}
            </div>
          ))}
    </div>,
    body,
  );
}

/**
 * The packing slip, set like a courier's shipping label: a bordered sticker inside its 210 × 99 mm third of the page,
 * ruled into boxes. The store (for returns) and the order number as a barcode; who it goes to and the cash the rider
 * collects, biggest; then the items to tick off while packing. Black lines and text only, no filled areas, so it
 * prints the same whether or not the browser prints backgrounds, on any printer.
 */
function Slip({ order, store }: { order: Order; store: StoreContact }) {
  const parcel = isActive(order.shipment) ? order.shipment : null;
  // What the courier was told to collect, once booked; until then what the order says.
  const cod = parcel ? parcel.cod : paymentIsCash(order.payment) ? order.total : 0;
  const lines = order.items.length > SLIP_LINES ? order.items.slice(0, SLIP_LINES - 1) : order.items;
  const more = order.items.length - lines.length;
  const count = itemCount(order);
  return (
    <article className="h-[99mm] border-b-[0.3mm] border-dashed border-[#9a9a9a] p-[6mm] [&:nth-child(3)]:border-b-0">
      <div className="flex h-full flex-col overflow-hidden rounded-[2.5mm] border-[0.6mm] border-[#000] text-[9pt] leading-[1.3]">
        <div className="flex h-[20mm] shrink-0 border-b-[0.4mm] border-[#000]">
          <div className="flex min-w-0 flex-1 items-center gap-[3.5mm] px-[4mm]">
            <img src={LOGO} alt="Matir Taan" className="h-[13mm] w-auto shrink-0" />
            <div className="min-w-0 border-l-[0.3mm] border-[#9a9a9a] pl-[3.5mm] text-[8pt] leading-[1.4]">
              <p className={SLIP_LABEL}>From</p>
              {store.phone && <p className="font-semibold tabular-nums">{store.phone}</p>}
              <p>{store.site}</p>
            </div>
          </div>
          <div className="flex w-[66mm] shrink-0 flex-col items-center justify-center border-l-[0.4mm] border-[#000]">
            <Barcode value={order.no} height={10} />
            <p className="mt-[0.8mm] text-[9.5pt] font-bold tracking-[0.14em] tabular-nums">{order.no}</p>
          </div>
        </div>

        <div className="flex h-[38mm] shrink-0 border-b-[0.4mm] border-[#000]">
          <div className="min-w-0 flex-1 px-[4mm] py-[2.5mm]">
            <p className={SLIP_LABEL}>Deliver to</p>
            <p className="truncate text-[15pt] font-extrabold leading-[1.25]">{order.customer.name}</p>
            <p className="text-[14pt] font-bold tracking-[0.02em] tabular-nums">{order.customer.phone}</p>
            <p className="mt-[0.5mm] line-clamp-3 text-[11pt] leading-[1.3] whitespace-pre-line">{withDistrict(order.customer.address, order.district, order.lang)}</p>
          </div>
          <div className="flex w-[66mm] shrink-0 flex-col border-l-[0.4mm] border-[#000]">
            <div className="flex flex-1 flex-col justify-center px-[4mm]">
              <p className={SLIP_LABEL}>{cod ? "Cash to collect" : "Prepaid"}</p>
              <p className="mt-[1.5mm] text-[26pt] leading-none font-extrabold tabular-nums">{cod ? money(cod) : "PAID"}</p>
              <p className="mt-[1.5mm] text-[8pt]">{cod ? paymentName(order.payment, "en") : `${paymentName(order.payment, "en")} · nothing to collect`}</p>
            </div>
            <p className="border-t-[0.4mm] border-[#000] px-[4mm] py-[1.2mm] text-[8pt] font-semibold">
              {parcel ? <span className="tabular-nums">{COURIER_NAME[parcel.courier].en} · {parcel.trackingCode ?? parcel.consignmentId}</span> : order.zone.name}
            </p>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col px-[4mm] py-[2mm]">
          <div className="flex items-baseline justify-between gap-[4mm]">
            <p className={SLIP_LABEL}>Items · {count}</p>
            <p className="text-[7.5pt] text-[#333]">Ordered {dhakaTime(order.createdAt, "date")}</p>
          </div>
          <ul className="mt-[0.8mm] grid grid-flow-col grid-cols-2 grid-rows-3 gap-x-[8mm] gap-y-[0.4mm] text-[9.5pt]">
            {lines.map((item, i) => (
              <li key={`${item.productId}:${item.variantId ?? i}`} className="flex min-w-0 items-center gap-[1.8mm]">
                <span aria-hidden className="size-[3mm] shrink-0 border-[0.25mm] border-[#000]" />
                <span className="min-w-0 flex-1 truncate">{item.name} <span className="text-[#444]">· {item.unit}</span></span>
                <span className="shrink-0 font-bold tabular-nums">× {item.qty}</span>
              </li>
            ))}
            {more > 0 && <li className="font-semibold">+ {more} more {more === 1 ? "line" : "lines"}, on the invoice</li>}
          </ul>
          {order.customer.note && <p className="mt-auto truncate pt-[1mm] text-[8.5pt]"><span className="font-bold">Note: </span>{order.customer.note}</p>}
        </div>
      </div>
    </article>
  );
}
