"use client";

import { PrintSheets, usePrint } from "@/components/print-docs";
import type { StoreContact } from "@/lib/site";
import type { Order } from "@/lib/types";

/** The customer's "Save as PDF or print": the browser's print window, with just the invoice on A4. */
export function InvoiceSave({ order, store, label }: { order: Order; store: StoreContact; label: string }) {
  const printer = usePrint("invoice");
  return (
    <>
      <PrintSheets ref={printer.root} doc={printer.doc} orders={[order]} store={store} />
      <button type="button" onClick={() => printer.print("invoice")} className="btn-primary h-11 px-5 text-label-md">
        {label}
      </button>
    </>
  );
}
