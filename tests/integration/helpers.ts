import { db } from "@/lib/db";

export const address = { fullName: "Test Buyer", line1: "1 Test Street", line2: "", city: "Austin", region: "TX", postalCode: "78704", country: "US" as const, phone: "" };

/** A fresh product with one variant, so tests don't depend on each other. */
export async function adjustableStock(stock: number) {
  const category = await db.category.findFirstOrThrow();
  const key = `test-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const product = await db.product.create({ data: { slug: key, name: "Test lamp", summary: "x", description: "x", priceCents: 4000, status: "ACTIVE", categoryId: category.id, variants: { create: { sku: key, priceCents: 4000, stock } } }, include: { variants: true } });
  return { productId: product.id, variantId: product.variants[0]!.id, price: 4000 };
}
