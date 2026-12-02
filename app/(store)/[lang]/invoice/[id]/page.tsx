import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FitWidth } from "@/components/fit-width";
import { Invoice } from "@/components/invoice";
import { InvoiceSave } from "@/components/invoice-actions";
import { ORDER_ID } from "@/lib/customers";
import { getSettings, loadOrder } from "@/lib/data";
import { t } from "@/lib/i18n";
import { storeContact } from "@/lib/site";
import { langOf } from "@/lib/lang";

/** 210 mm at the screen's 96 px to the inch. */
const A4_WIDTH_PX = 794;

const find = async (id: string) => (ORDER_ID.test(id) ? loadOrder(id).catch(() => null) : null);

export async function generateMetadata({ params }: PageProps<"/[lang]/invoice/[id]">): Promise<Metadata> {
  const { lang: raw, id } = await params;
  const d = t(langOf(raw));
  const order = await find(id);
  return { title: order ? `${d.invoice} ${order.no}` : d.invoice, robots: { index: false, follow: false } };
}

/**
 * A customer's invoice, to save as a PDF or print. The link holds the order's key, which can't be guessed (it ends
 * in random characters), like the link to the order's own file in Blob, so whoever has it may see the invoice: the
 * customer from their order page, or a link the team sent them on WhatsApp.
 */
export default async function InvoicePage({ params }: PageProps<"/[lang]/invoice/[id]">) {
  const lang = langOf((await params).lang);
  const d = t(lang);
  const [order, settings] = await Promise.all([find((await params).id), getSettings()]);
  if (!order) notFound();
  const store = storeContact(settings.store);

  return (
    <div className="container-page pt-8 pb-16 sm:pt-12">
      <div className="mx-auto max-w-[210mm]">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-h2">{d.invoice} {order.no}</h1>
            <p className="mt-1 text-body-sm text-fg-secondary">{d.invoiceHint}</p>
          </div>
          <InvoiceSave order={order} store={store} label={d.invoiceSave} />
        </div>
        <FitWidth width={A4_WIDTH_PX}>
          <div className="overflow-hidden rounded-md bg-[#fff] text-[#000] shadow-[0_1px_3px_rgb(0_0_0/0.12),0_8px_24px_rgb(0_0_0/0.08)]">
            <Invoice order={order} store={store} />
          </div>
        </FitWidth>
      </div>
    </div>
  );
}
