import "server-only";
import { db } from "@/lib/db";
import { variantLabel } from "@/lib/format";
import { calculateTotals, promoProblem } from "@/lib/pricing";
import type { ShippingKey } from "@/lib/shipping";
import { MAX_PER_LINE, type CartInput } from "@/lib/validation";

export type CartLine = {
  variantId: string; productId: string; slug: string; name: string; label: string; color: string; sku: string; imageUrl: string | null;
  unitPriceCents: number; quantity: number; available: number;
};
export type Quote = {
  lines: CartLine[]; notices: string[]; promo: { id: string; code: string; description: string } | null; promoError: string | null;
  subtotalCents: number; discountCents: number; shippingCents: number; totalCents: number;
};

/** Prices a bag from the database. Prices or totals sent by the browser are never trusted. */
export async function quoteCart(items: CartInput, promoCode = "", method: ShippingKey = "STANDARD"): Promise<Quote> {
  const variants = await db.productVariant.findMany({
    where: { id: { in: items.map((i) => i.variantId) }, isActive: true, product: { status: "ACTIVE", category: { isActive: true } } },
    include: { product: { select: { id: true, slug: true, name: true, images: { orderBy: { position: "asc" }, select: { url: true, color: true } } } } },
  });
  const byId = new Map(variants.map((v) => [v.id, v]));
  const lines: CartLine[] = [];
  const notices: string[] = [];
  let missing = 0;

  for (const item of items) {
    const v = byId.get(item.variantId);
    if (!v) { missing++; continue; }
    const label = variantLabel(v);
    const title = label ? `${v.product.name} (${label})` : v.product.name;
    if (v.stock <= 0) { notices.push(`${title} has sold out, so we took it out of your bag.`); continue; }
    const available = Math.min(v.stock, MAX_PER_LINE);
    const quantity = Math.min(item.quantity, available);
    if (quantity < item.quantity) notices.push(`Only ${available} of ${title} left. We updated the quantity.`);
    lines.push({
      variantId: v.id, productId: v.product.id, slug: v.product.slug, name: v.product.name, label, color: v.color, sku: v.sku,
      imageUrl: (v.product.images.find((i) => i.color === v.color) ?? v.product.images[0])?.url ?? null,
      unitPriceCents: v.priceCents, quantity, available,
    });
  }
  if (missing) notices.push(missing === 1 ? "One item is no longer sold, so we took it out of your bag." : `${missing} items are no longer sold, so we took them out of your bag.`);

  const subtotal = lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  const found = promoCode ? await db.promoCode.findUnique({ where: { code: promoCode } }) : null;
  const promoError = promoCode ? promoProblem(found, subtotal) : null;
  const promo = found && !promoError ? found : null;
  return { lines, notices, promo: promo && { id: promo.id, code: promo.code, description: promo.description }, promoError, ...calculateTotals(subtotal, promo, method) };
}

/** Replaces the saved bag, ignoring variants that no longer exist. */
export async function saveCart(userId: string, items: CartInput) {
  const known = await db.productVariant.findMany({ where: { id: { in: items.map((i) => i.variantId) } }, select: { id: true } });
  const ids = new Set(known.map((v) => v.id));
  const data = items.filter((i) => ids.has(i.variantId)).map((i) => ({ userId, ...i }));
  await db.$transaction([db.cartItem.deleteMany({ where: { userId } }), db.cartItem.createMany({ data, skipDuplicates: true })]);
}
