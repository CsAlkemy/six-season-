import type { Metadata } from "next";

import { CreateOrder } from "@/components/admin/create-order";
import { loadProducts, loadSettings } from "@/lib/data";
import { normalizePhone } from "@/lib/pricing";
import { smsEnabled } from "@/lib/sms";

import { productOptions } from "../product-options";

export const metadata: Metadata = { title: "Create order" };

/** Orders keyed in by the team, for phone, WhatsApp and walk-in customers; `?phone=` starts it for a known customer. */
export default async function NewOrderPage({ searchParams }: PageProps<"/admin/orders/new">) {
  const { phone: asked } = (await searchParams) as { phone?: string };
  const phone = asked ? (normalizePhone(asked) ?? "") : "";
  const [products, settings] = await Promise.all([loadProducts(), loadSettings()]);
  return <CreateOrder options={productOptions(products)} zones={settings.delivery.zones.filter((z) => z.active)} methods={settings.payments.methods} sms={smsEnabled()} phone={phone} />;
}
