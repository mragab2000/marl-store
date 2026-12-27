"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { categorySchema, invalid, productSchema, promoSchema, type ActionResult, type ProductInput } from "@/lib/validation";
import { adminAction, isUniqueError, UserError } from "../action";
import { advanceOrder, cancelUnpaidOrder, refundOrder, releaseStaleOrders } from "../orders";

const id = z.string().min(1).max(40);
const refresh = () => revalidatePath("/", "layout");
const done = (message: string) => ({ ok: true as const, data: undefined, message });

// ── Products ──

export async function saveProduct(productId: string | null, input: ProductInput): Promise<ActionResult<{ id: string }>> {
  return adminAction(async (admin) => {
    const parsed = productSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const { variants, images, ...fields } = parsed.data;
    if (!(await db.category.count({ where: { id: fields.categoryId } }))) return { ok: false, error: "Choose a category.", fields: { categoryId: "Choose a category." } };
    const active = variants.filter((v) => v.isActive);
    const priceCents = Math.min(...(active.length ? active : variants).map((v) => v.priceCents));
    if (fields.compareAtCents !== null && fields.compareAtCents <= priceCents) return { ok: false, error: "The original price must be higher than the selling price.", fields: { compareAtCents: "Must be higher than the selling price." } };
    const data = { ...fields, priceCents };
    try {
      const saved = await db.$transaction(async (tx) => {
        const product = productId ? await tx.product.update({ where: { id: id.parse(productId) }, data }) : await tx.product.create({ data });
        await tx.productImage.deleteMany({ where: { productId: product.id } });
        await tx.productImage.createMany({ data: images.map((image, position) => ({ ...image, position, productId: product.id })) });

        const current = await tx.productVariant.findMany({ where: { productId: product.id } });
        const keep = new Set(variants.map((v) => v.id).filter(Boolean));
        await tx.productVariant.deleteMany({ where: { productId: product.id, id: { notIn: current.filter((v) => keep.has(v.id)).map((v) => v.id) } } });
        // Park names first, so swapping two variants' SKUs or options doesn't trip the unique keys halfway through.
        for (const v of current) if (keep.has(v.id)) await tx.productVariant.update({ where: { id: v.id }, data: { sku: `~${v.id}`, size: `~${v.id}` } });
        for (const [position, { id: variantId, stock, ...v }] of variants.entries()) {
          const before = current.find((c) => c.id === variantId);
          if (before) {
            // Stock is edited on the inventory page, so an open product form can't overwrite a sale made meanwhile.
            await tx.productVariant.update({ where: { id: before.id }, data: { ...v, position } });
          } else {
            const created = await tx.productVariant.create({ data: { ...v, stock, position, productId: product.id } });
            if (stock > 0) await tx.stockMovement.create({ data: { variantId: created.id, delta: stock, reason: "INITIAL", userId: admin.id } });
          }
        }
        return product;
      }, { timeout: 20_000 });
      refresh();
      return { ok: true, data: { id: saved.id }, message: productId ? "Product saved." : "Product added." };
    } catch (error) {
      if (isUniqueError(error)) return { ok: false, error: "That web address or one of the SKUs is already used by another product." };
      throw error;
    }
  });
}

export async function deleteProduct(productId: string): Promise<ActionResult> {
  return adminAction(async () => {
    await db.product.delete({ where: { id: id.parse(productId) } }); // Orders keep their own copy of what was bought.
    refresh();
    return done("Product deleted.");
  });
}

// ── Categories ──

export async function saveCategory(categoryId: string | null, _: ActionResult | null, form: FormData): Promise<ActionResult> {
  return adminAction<undefined>(async () => {
    const parsed = categorySchema.safeParse({ name: form.get("name"), slug: form.get("slug"), description: form.get("description") ?? "", imageUrl: form.get("imageUrl") ?? "", sortOrder: form.get("sortOrder") || 0, isActive: form.get("isActive") === "on" });
    if (!parsed.success) return invalid(parsed.error);
    const data = { ...parsed.data, imageUrl: parsed.data.imageUrl || null };
    try {
      if (categoryId) await db.category.update({ where: { id: id.parse(categoryId) }, data });
      else await db.category.create({ data });
    } catch (error) {
      if (isUniqueError(error)) return { ok: false, error: "Another category already uses that name or web address." };
      throw error;
    }
    refresh();
    return done("Category saved.");
  });
}

export async function deleteCategory(categoryId: string): Promise<ActionResult> {
  return adminAction<undefined>(async () => {
    const count = await db.product.count({ where: { categoryId: id.parse(categoryId) } });
    if (count) return { ok: false, error: `Move its ${count} product${count === 1 ? "" : "s"} to another category first.` };
    await db.category.delete({ where: { id: categoryId } });
    refresh();
    return done("Category deleted.");
  });
}

// ── Inventory ──

export async function adjustStock(variantId: string, delta: number, note: string): Promise<ActionResult<{ stock: number }>> {
  return adminAction<{ stock: number }>(async (admin) => {
    const parsed = z.object({ variantId: id, delta: z.number().int().min(-100_000).max(100_000).refine((d) => d !== 0, "Enter how many to add or remove."), note: z.string().trim().max(200) }).safeParse({ variantId, delta, note });
    if (!parsed.success) return invalid(parsed.error);
    const { data } = parsed;
    // Applied as a difference, not a new total, so it stays right when orders arrive at the same moment.
    const stock = await db.$transaction(async (tx) => {
      const { count } = await tx.productVariant.updateMany({ where: { id: data.variantId, stock: { gte: -data.delta } }, data: { stock: { increment: data.delta } } });
      if (count === 0) throw new UserError("There isn’t that much stock to remove.");
      await tx.stockMovement.create({ data: { variantId: data.variantId, delta: data.delta, reason: "ADJUSTMENT", note: data.note, userId: admin.id } });
      return (await tx.productVariant.findUniqueOrThrow({ where: { id: data.variantId } })).stock;
    });
    refresh();
    return { ok: true, data: { stock }, message: `Stock is now ${stock}.` };
  });
}

// ── Orders ──

export async function updateOrderStatus(orderId: string, _: ActionResult | null, form: FormData): Promise<ActionResult> {
  return adminAction<undefined>(async (admin) => {
    const parsed = z.object({ status: z.enum(["PROCESSING", "SHIPPED", "DELIVERED"]), carrier: z.string().trim().max(60), trackingNumber: z.string().trim().max(100) }).safeParse({ status: form.get("status"), carrier: form.get("carrier") ?? "", trackingNumber: form.get("trackingNumber") ?? "" });
    if (!parsed.success) return invalid(parsed.error);
    const { status, ...tracking } = parsed.data;
    await advanceOrder(id.parse(orderId), status, tracking, admin.id);
    refresh();
    return done("Order updated.");
  });
}

export async function refund(orderId: string, returnStock: boolean): Promise<ActionResult> {
  return adminAction(async (admin) => {
    await refundOrder(id.parse(orderId), returnStock === true, admin.id);
    refresh();
    return done("Order refunded.");
  });
}

export async function cancelOrder(orderId: string): Promise<ActionResult> {
  return adminAction<undefined>(async (admin) => {
    const cancelled = await cancelUnpaidOrder(id.parse(orderId), "Cancelled by the store", admin.id);
    refresh();
    return cancelled ? done("Order cancelled.") : { ok: false, error: "This order has already been paid or cancelled. Refresh the page." };
  });
}

export async function releaseExpired(): Promise<ActionResult> {
  return adminAction(async () => {
    const released = await releaseStaleOrders(100);
    refresh();
    return done(released ? `Released stock from ${released} abandoned order${released === 1 ? "" : "s"}.` : "No abandoned orders to release.");
  });
}

// ── Customers ──

/** Stops the last administrator from being locked out. */
async function assertNotLastAdmin(userId: string) {
  const others = await db.user.count({ where: { role: "ADMIN", isActive: true, id: { not: userId } } });
  if (others === 0) throw new UserError("This is the only administrator. Make someone else an administrator first.");
}

export async function setCustomerActive(userId: string, isActive: boolean): Promise<ActionResult> {
  return adminAction<undefined>(async (admin) => {
    if (userId === admin.id) return { ok: false, error: "You can’t suspend your own account." };
    if (!isActive) await assertNotLastAdmin(userId);
    await db.$transaction([db.user.update({ where: { id: id.parse(userId) }, data: { isActive: isActive === true } }), db.session.deleteMany({ where: { userId } })]);
    refresh();
    return done(isActive ? "Account restored." : "Account suspended and signed out.");
  });
}

export async function setCustomerRole(userId: string, role: "ADMIN" | "CUSTOMER"): Promise<ActionResult> {
  return adminAction<undefined>(async (admin) => {
    if (userId === admin.id) return { ok: false, error: "You can’t change your own role." };
    const next = z.enum(["ADMIN", "CUSTOMER"]).parse(role);
    if (next === "CUSTOMER") await assertNotLastAdmin(userId);
    await db.user.update({ where: { id: id.parse(userId) }, data: { role: next } });
    refresh();
    return done(next === "ADMIN" ? "They’re now an administrator." : "They’re no longer an administrator.");
  });
}

export async function deleteCustomer(userId: string): Promise<ActionResult> {
  return adminAction<undefined>(async (admin) => {
    if (userId === admin.id) return { ok: false, error: "You can’t delete your own account." };
    await assertNotLastAdmin(userId);
    await db.user.delete({ where: { id: id.parse(userId) } }); // Their orders stay for your records.
    refresh();
    return done("Account deleted.");
  });
}

// ── Promo codes ──

export async function savePromo(promoId: string | null, _: ActionResult | null, form: FormData): Promise<ActionResult> {
  return adminAction<undefined>(async () => {
    const type = String(form.get("type"));
    const number = (key: string) => (String(form.get(key) ?? "").trim() === "" ? null : Number(form.get(key)));
    const day = (key: string, time: string) => (form.get(key) ? new Date(`${form.get(key)}T${time}Z`) : null);
    const value = number("value") ?? 0;
    const parsed = promoSchema.safeParse({
      code: form.get("code"), description: form.get("description") ?? "", type,
      value: type === "FREE_SHIPPING" ? 0 : type === "FIXED" ? Math.round(value * 100) : value,
      minSubtotalCents: Math.round((number("minSubtotal") ?? 0) * 100), maxRedemptions: number("maxRedemptions"),
      startsAt: day("startsAt", "00:00:00"), endsAt: day("endsAt", "23:59:59"), isActive: form.get("isActive") === "on", showInBanner: form.get("showInBanner") === "on",
    });
    if (!parsed.success) return invalid(parsed.error);
    try {
      if (promoId) await db.promoCode.update({ where: { id: id.parse(promoId) }, data: parsed.data });
      else await db.promoCode.create({ data: parsed.data });
    } catch (error) {
      if (isUniqueError(error)) return { ok: false, error: "That code already exists.", fields: { code: "Already exists." } };
      throw error;
    }
    refresh();
    return done("Promo code saved.");
  });
}

export async function deletePromo(promoId: string): Promise<ActionResult> {
  return adminAction(async () => {
    await db.promoCode.delete({ where: { id: id.parse(promoId) } });
    refresh();
    return done("Promo code deleted.");
  });
}
