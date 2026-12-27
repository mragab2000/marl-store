"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { cartItemsSchema, checkoutSchema, invalid, promoText, type ActionResult } from "@/lib/validation";
import { guard } from "../action";
import { clientIp, getUser, underLimit } from "../auth";
import { quoteCart, saveCart, type Quote } from "../cart";
import { createOrder } from "../orders";

const quoteInput = z.object({ items: cartItemsSchema, promoCode: promoText.default(""), method: z.enum(["STANDARD", "EXPRESS"]).default("STANDARD") });

/** Current prices, stock and totals for a bag. Also saves it for signed-in customers. */
export async function getQuote(input: z.input<typeof quoteInput>): Promise<ActionResult<Quote>> {
  return guard(async () => {
    const parsed = quoteInput.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const { items, promoCode, method } = parsed.data;
    if (promoCode && !(await underLimit("promo", await clientIp(), 120, 15))) return { ok: false, error: "Too many attempts. Wait a few minutes and try again." };
    const quote = await quoteCart(items, promoCode, method);
    const user = await getUser();
    if (user) await saveCart(user.id, quote.lines.map(({ variantId, quantity }) => ({ variantId, quantity })));
    return { ok: true, data: quote };
  });
}

/** Combines this browser's bag with the one saved to the account, keeping the larger quantity of each item. */
export async function mergeCart(input: z.input<typeof cartItemsSchema>): Promise<ActionResult<Quote>> {
  return guard(async () => {
    const user = await getUser();
    const parsed = cartItemsSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const merged = new Map(parsed.data.map((i) => [i.variantId, i.quantity]));
    if (user) {
      for (const s of await db.cartItem.findMany({ where: { userId: user.id }, orderBy: { addedAt: "asc" } })) merged.set(s.variantId, Math.max(s.quantity, merged.get(s.variantId) ?? 0));
    }
    const quote = await quoteCart([...merged].slice(0, 50).map(([variantId, quantity]) => ({ variantId, quantity })));
    if (user) await saveCart(user.id, quote.lines.map(({ variantId, quantity }) => ({ variantId, quantity })));
    return { ok: true, data: quote };
  });
}

export async function toggleWishlist(productId: string): Promise<ActionResult<{ saved: boolean }>> {
  return guard(async () => {
    const user = await getUser();
    if (!user) return { ok: false, error: "Sign in to save things to your wishlist." };
    const where = { userId_productId: { userId: user.id, productId: String(productId) } };
    const existing = await db.wishlistItem.findUnique({ where });
    if (existing) await db.wishlistItem.delete({ where });
    else {
      if (!(await db.product.count({ where: { id: String(productId), status: "ACTIVE" } }))) return { ok: false, error: "That product is no longer available." };
      await db.wishlistItem.upsert({ where, create: { userId: user.id, productId }, update: {} });
    }
    revalidatePath("/wishlist");
    return { ok: true, data: { saved: !existing } };
  });
}

export async function placeOrder(input: z.input<typeof checkoutSchema>): Promise<ActionResult<{ url: string }>> {
  return guard(async () => {
    const parsed = checkoutSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    // Each attempt holds stock, so limit how much one visitor can tie up.
    if (!(await underLimit("checkout", await clientIp(), 20, 15))) return { ok: false, error: "Too many checkout attempts. Wait a few minutes and try again." };
    const user = await getUser();
    return { ok: true, data: { url: await createOrder(parsed.data, user?.id ?? null) } };
  });
}
