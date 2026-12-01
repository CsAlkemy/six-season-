import type { ProductOption } from "@/components/admin/create-order";
import type { Product } from "@/lib/types";
import { variantsOf } from "@/lib/variants";

/** Every size of every product, as Create order and Edit order list them. Hidden products can be sold by phone. */
export const productOptions = (products: Product[]): ProductOption[] =>
  products.flatMap((p) =>
    variantsOf(p).map((v) => ({ key: `${p.id}:${v.id}`, productId: p.id, variantId: v.id, name: p.name.en, nameBn: p.name.bn, size: v.label.en, price: v.price, stock: v.stock ?? null, inStock: v.inStock, image: p.image, active: p.active })),
  );
