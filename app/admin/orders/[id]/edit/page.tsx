import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CreateOrder, type OrderEdit, type ProductOption } from "@/components/admin/create-order";
import { LinkButton, PageBody, PageHeader } from "@/components/admin/ui";
import { loadOrder, loadProducts, loadSettings } from "@/lib/data";
import { guessDistrict } from "@/lib/districts";
import { editBlock } from "@/lib/orders";
import { findVariant } from "@/lib/variants";

import { productOptions } from "../../product-options";

/** Saving can return units to stock and take others; it waits on Blob like the order page. */
export const maxDuration = 60;

export async function generateMetadata({ params }: PageProps<"/admin/orders/[id]/edit">): Promise<Metadata> {
  const order = await loadOrder((await params).id);
  return { title: order ? `Edit order #${order.no}` : "Order not found" };
}

/** Edit order: Create order's form, started from an order that hasn't shipped, saving back to it. */
export default async function EditOrderPage({ params }: PageProps<"/admin/orders/[id]/edit">) {
  const { id } = await params;
  const [order, products, settings] = await Promise.all([loadOrder(id), loadProducts(), loadSettings()]);
  if (!order) notFound();

  const blocked = editBlock(order);
  if (blocked) {
    return (
      <PageBody>
        <PageHeader
          crumbs={[{ label: "Orders", href: "/admin/orders" }, { label: `#${order.no}`, href: `/admin/orders/${order.id}` }, { label: "Edit" }]}
          title={`Order #${order.no} can't be edited`}
          description={blocked}
          actions={<LinkButton variant="outline" href={`/admin/orders/${order.id}`}>Back to the order</LinkButton>}
        />
      </PageBody>
    );
  }

  // Each line as the form keys it (product:size), with the price it was sold at.
  const lines = order.items.map((item) => {
    const product = products.find((p) => p.id === item.productId);
    const variant = product && findVariant(product, item.variantId);
    return { key: `${item.productId}:${variant?.id ?? item.variantId ?? ""}`, qty: item.qty, price: item.price, item, live: Boolean(variant) };
  });
  // Sizes deleted since still show, so their line can stay or shrink.
  const gone: ProductOption[] = lines
    .filter((l) => !l.live)
    .map((l) => ({ key: l.key, productId: l.item.productId, variantId: l.item.variantId ?? "", name: l.item.name, nameBn: l.item.name, size: l.item.unit, price: l.item.price, stock: 0, inStock: false, image: null, active: false, gone: true }));
  // What the order holds off the shelf, which it may keep however low stock is now. Orders that never took stock hold none.
  const held: Record<string, number> = {};
  if (order.stockTaken) for (const l of lines) held[l.key] = (held[l.key] ?? 0) + l.qty;

  const edit: OrderEdit = {
    id: order.id,
    no: order.no,
    total: order.total,
    held,
    draft: {
      lang: order.lang,
      phone: order.customer.phone,
      name: order.customer.name,
      address: order.customer.address,
      note: order.customer.note,
      district: order.district ?? guessDistrict(order.customer.address) ?? "",
      lines: lines.map(({ key, qty, price }) => ({ key, qty, price })),
      zoneId: order.zone.id,
      methodId: order.payment.method,
      trxId: order.payment.trxId,
      adminNote: order.adminNote ?? "",
      discount: order.discount ? String(order.discount) : "",
      discountIn: "taka",
    },
  };
  // Its own zone stays on the list even if it has since been switched off.
  const zones = settings.delivery.zones.filter((z) => z.active || z.id === order.zone.id);
  return <CreateOrder options={[...productOptions(products), ...gone]} zones={zones} methods={settings.payments.methods} sms={false} edit={edit} />;
}
