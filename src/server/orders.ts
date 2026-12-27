import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import type Stripe from "stripe";
import type { z } from "zod";
import type { OrderStatus } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db";
import { env } from "@/lib/env";
import { SHIPPING } from "@/lib/shipping";
import type { checkoutSchema } from "@/lib/validation";
import { UserError } from "./action";
import { quoteCart } from "./cart";
import { sendOrderConfirmation, sendRefunded, sendShipped } from "./email";
import { stripe } from "./stripe";

type CheckoutInput = z.output<typeof checkoutSchema>;
const CURRENCY = "usd";
/** Stripe's minimum session life is 30 minutes; stock is held for that long. */
const HOLD_MINUTES = 31;

// No 0/O or 1/I/L, so numbers can be read out over the phone.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const orderNumber = () => "M-" + Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

/**
 * Reserves stock, creates a PENDING order, then opens a Stripe Checkout session for it.
 * Returns the URL to send the shopper to.
 */
export async function createOrder(input: CheckoutInput, userId: string | null): Promise<string> {
  await releaseStaleOrders();
  const quote = await quoteCart(input.items, input.promoCode, input.shippingMethod);
  if (quote.notices.length) throw new UserError(`${quote.notices[0]} Check your bag and try again.`);
  if (quote.promoError) throw new UserError(quote.promoError);
  if (quote.totalCents !== input.expectedTotalCents) throw new UserError("Prices changed while you were checking out. Review the new total, then try again.");
  if (quote.totalCents > 0 && quote.totalCents < 50) throw new UserError("Card payments start at $0.50. Add something else to your bag.");

  const { address } = input;
  const order = await db.$transaction(async (tx) => {
    // Sorted so two checkouts for the same items lock rows in the same order and can't deadlock.
    for (const line of [...quote.lines].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
      const { count } = await tx.productVariant.updateMany({
        where: { id: line.variantId, isActive: true, stock: { gte: line.quantity } },
        data: { stock: { decrement: line.quantity } },
      });
      if (count === 0) throw new UserError(`${line.name} has just sold out. Check your bag and try again.`);
    }
    if (quote.promo) {
      const { count } = await tx.promoCode.updateMany({
        where: { id: quote.promo.id, isActive: true, OR: [{ maxRedemptions: null }, { redemptions: { lt: tx.promoCode.fields.maxRedemptions } }] },
        data: { redemptions: { increment: 1 } },
      });
      if (count === 0) throw new UserError("That code has been fully used.");
    }
    if (userId && input.saveAddress) {
      const isDefault = (await tx.address.count({ where: { userId } })) === 0;
      const exists = await tx.address.findFirst({ where: { userId, line1: address.line1, postalCode: address.postalCode, fullName: address.fullName } });
      if (!exists) await tx.address.create({ data: { userId, ...address, isDefault } });
    }
    const created = await tx.order.create({
      data: {
        number: orderNumber(), accessToken: randomBytes(24).toString("base64url"), userId, email: input.email, currency: CURRENCY,
        subtotalCents: quote.subtotalCents, discountCents: quote.discountCents, shippingCents: quote.shippingCents, totalCents: quote.totalCents,
        promoCodeId: quote.promo?.id, promoCodeText: quote.promo?.code, shippingMethod: input.shippingMethod,
        shipName: address.fullName, shipLine1: address.line1, shipLine2: address.line2, shipCity: address.city, shipRegion: address.region,
        shipPostalCode: address.postalCode, shipCountry: address.country, shipPhone: address.phone,
        items: { create: quote.lines.map((l) => ({ productId: l.productId, variantId: l.variantId, name: l.name, sku: l.sku, variantLabel: l.label, imageUrl: l.imageUrl, unitPriceCents: l.unitPriceCents, quantity: l.quantity })) },
        events: { create: { status: "PENDING", note: "Order placed, waiting for payment" } },
      },
    });
    await tx.stockMovement.createMany({ data: quote.lines.map((l) => ({ variantId: l.variantId, delta: -l.quantity, reason: "SALE" as const, orderId: created.id })) });
    return created;
  }, { timeout: 15_000 });

  const orderUrl = `${env().APP_URL}/order/${order.accessToken}`;
  if (order.totalCents === 0) {
    await markPaid(order.id, null);
    return `${orderUrl}?placed=1`;
  }

  try {
    const image = (path: string | null) => (path && env().APP_URL.startsWith("https://") ? [env().APP_URL + path] : undefined);
    const coupon = order.discountCents
      ? await stripe().coupons.create({ amount_off: order.discountCents, currency: CURRENCY, duration: "once", max_redemptions: 1, name: order.promoCodeText ?? "Discount" }, { idempotencyKey: `coupon-${order.id}` })
      : null;
    const session = await stripe().checkout.sessions.create(
      {
        mode: "payment",
        client_reference_id: order.id,
        customer_email: order.email,
        metadata: { orderId: order.id, orderNumber: order.number },
        payment_intent_data: { metadata: { orderId: order.id, orderNumber: order.number }, description: `Marl order ${order.number}` },
        line_items: quote.lines.map((l) => ({
          quantity: l.quantity,
          price_data: { currency: CURRENCY, unit_amount: l.unitPriceCents, product_data: { name: l.name, ...(l.label && { description: l.label }), images: image(l.imageUrl) } },
        })),
        ...(coupon && { discounts: [{ coupon: coupon.id }] }),
        shipping_options: [{ shipping_rate_data: { type: "fixed_amount", display_name: SHIPPING[order.shippingMethod].label, fixed_amount: { amount: order.shippingCents, currency: CURRENCY } } }],
        expires_at: Math.floor(Date.now() / 1000) + HOLD_MINUTES * 60,
        success_url: `${orderUrl}?placed=1`,
        cancel_url: `${env().APP_URL}/api/checkout/cancel?token=${order.accessToken}`,
      },
      { idempotencyKey: `checkout-${order.id}` },
    );
    if (!session.url) throw new Error("Stripe returned a session without a URL");
    await db.order.update({ where: { id: order.id }, data: { stripeSessionId: session.id } });
    return session.url;
  } catch (error) {
    await cancelPending(order.id, "Payment page could not be opened");
    if (error instanceof UserError) throw error;
    console.error("[checkout]", error);
    throw new UserError("We couldn’t open the payment page. You haven’t been charged. Try again in a moment.");
  }
}

const mailInclude = { items: true } as const;

/** Safe to call any number of times: only the first call moves the order out of PENDING. */
export async function markPaid(orderId: string, paymentIntentId: string | null) {
  const paid = await db.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({ where: { id: orderId, status: "PENDING" }, data: { status: "PAID", paidAt: new Date(), stripePaymentIntentId: paymentIntentId } });
    if (count === 0) return null;
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: mailInclude });
    for (const item of order.items) {
      if (item.productId) await tx.product.updateMany({ where: { id: item.productId }, data: { unitsSold: { increment: item.quantity } } });
    }
    if (order.userId) await tx.cartItem.deleteMany({ where: { userId: order.userId, variantId: { in: order.items.flatMap((i) => i.variantId ?? []) } } });
    await tx.orderEvent.create({ data: { orderId, status: "PAID", note: paymentIntentId ? "Payment received" : "Nothing to pay" } });
    return order;
  });
  if (paid) await sendOrderConfirmation(paid);
  return paid !== null;
}

/** Puts stock back exactly once per order. */
async function restock(tx: Tx, orderId: string) {
  const { count } = await tx.order.updateMany({ where: { id: orderId, restockedAt: null }, data: { restockedAt: new Date() } });
  if (count === 0) return;
  const items = await tx.orderItem.findMany({ where: { orderId, variantId: { not: null } }, orderBy: { variantId: "asc" } });
  for (const item of items) {
    const variantId = item.variantId!;
    await tx.productVariant.updateMany({ where: { id: variantId }, data: { stock: { increment: item.quantity } } });
    await tx.stockMovement.create({ data: { variantId, delta: item.quantity, reason: "RELEASE", orderId } });
  }
}

/** Cancels an unpaid order and frees what it was holding. */
async function cancelPending(orderId: string, note: string, actorId?: string) {
  return db.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({ where: { id: orderId, status: "PENDING" }, data: { status: "CANCELLED" } });
    if (count === 0) return false;
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    if (order.promoCodeId) await tx.promoCode.updateMany({ where: { id: order.promoCodeId, redemptions: { gt: 0 } }, data: { redemptions: { decrement: 1 } } });
    await restock(tx, orderId);
    await tx.orderEvent.create({ data: { orderId, status: "CANCELLED", note, actorId } });
    return true;
  });
}

const intentId = (s: Stripe.Checkout.Session) => (typeof s.payment_intent === "string" ? s.payment_intent : (s.payment_intent?.id ?? null));

/** Applies what Stripe says about a session to its order. Used by the webhook and the return page. */
export async function applySession(session: Stripe.Checkout.Session) {
  const order = await db.order.findUnique({ where: { stripeSessionId: session.id }, select: { id: true, status: true, totalCents: true } });
  if (!order) return false;
  if (session.status === "expired") return cancelPending(order.id, "Payment window expired");
  if (session.payment_status !== "paid") return false;
  if (session.amount_total !== order.totalCents) {
    // Should be impossible. Leave the order for a person to look at instead of shipping it.
    console.error(`[stripe] Order ${order.id} expected ${order.totalCents} but session ${session.id} paid ${session.amount_total}`);
    return false;
  }
  return markPaid(order.id, intentId(session));
}

/** Checks Stripe directly, so orders still complete when a webhook is late or not configured. */
export async function syncWithStripe(order: { status: OrderStatus; stripeSessionId: string | null }) {
  if (order.status !== "PENDING" || !order.stripeSessionId) return false;
  try {
    return await applySession(await stripe().checkout.sessions.retrieve(order.stripeSessionId));
  } catch (error) {
    console.error("[stripe] Could not check session", error);
    return false;
  }
}

/** Closes the payment page first, so nobody can pay for an order we have just cancelled. */
export async function cancelUnpaidOrder(orderId: string, note: string, actorId?: string) {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order || order.status !== "PENDING") return false;
  if (order.stripeSessionId) {
    const session = await stripe().checkout.sessions.retrieve(order.stripeSessionId);
    if (session.status === "complete") { await applySession(session); return false; }
    if (session.status === "open") await stripe().checkout.sessions.expire(session.id);
  }
  return cancelPending(orderId, note, actorId);
}

/** Safety net for missed "session expired" webhooks. */
export async function releaseStaleOrders(limit = 5) {
  const stale = await db.order.findMany({
    where: { status: "PENDING", createdAt: { lt: new Date(Date.now() - (HOLD_MINUTES + 5) * 60_000) } },
    orderBy: { createdAt: "asc" }, take: limit, select: { id: true },
  });
  let released = 0;
  for (const { id } of stale) {
    try { if (await cancelUnpaidOrder(id, "Payment window expired")) released++; } catch (error) { console.error("[orders] Could not release", id, error); }
  }
  return released;
}

// ── Admin ──

export const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  PAID: ["PROCESSING", "SHIPPED"],
  PROCESSING: ["SHIPPED"],
  SHIPPED: ["DELIVERED"],
};

export async function advanceOrder(orderId: string, to: OrderStatus, tracking: { carrier: string; trackingNumber: string }, actorId: string) {
  const from = (Object.keys(NEXT_STATUS) as OrderStatus[]).filter((s) => NEXT_STATUS[s]?.includes(to));
  const order = await db.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({ where: { id: orderId, status: { in: from } }, data: { status: to, ...(to === "SHIPPED" && tracking) } });
    if (count === 0) throw new UserError("This order has changed since you opened it. Refresh the page.");
    await tx.orderEvent.create({ data: { orderId, status: to, actorId, note: to === "SHIPPED" ? [tracking.carrier, tracking.trackingNumber].filter(Boolean).join(" ") : "" } });
    return tx.order.findUniqueOrThrow({ where: { id: orderId }, include: mailInclude });
  });
  if (to === "SHIPPED") await sendShipped(order);
}

/** Records a full refund once. Called after Stripe confirms, by the admin action or the webhook. */
export async function markRefunded(orderId: string, note: string, actorId?: string) {
  const order = await db.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({ where: { id: orderId, status: { in: ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"] } }, data: { status: "REFUNDED" } });
    if (count === 0) return null;
    await tx.orderEvent.create({ data: { orderId, status: "REFUNDED", note, actorId } });
    return tx.order.findUniqueOrThrow({ where: { id: orderId }, include: mailInclude });
  });
  if (order) await sendRefunded(order);
  return order !== null;
}

export async function refundOrder(orderId: string, returnStock: boolean, actorId: string) {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order || !["PAID", "PROCESSING", "SHIPPED", "DELIVERED"].includes(order.status)) throw new UserError("This order can’t be refunded.");
  if (order.stripePaymentIntentId) {
    try {
      // The idempotency key means a double click or retry can't refund twice.
      await stripe().refunds.create({ payment_intent: order.stripePaymentIntentId, metadata: { orderId } }, { idempotencyKey: `refund-${orderId}` });
    } catch (error) {
      const code = typeof error === "object" && error && "code" in error ? error.code : "";
      if (code !== "charge_already_refunded") {
        console.error("[refund]", error);
        throw new UserError("Stripe didn’t accept the refund, so nothing has changed. Check the payment in your Stripe dashboard.");
      }
    }
  }
  await markRefunded(orderId, order.stripePaymentIntentId ? "Refunded through Stripe" : "Refunded", actorId);
  if (returnStock) await db.$transaction((tx) => restock(tx, orderId));
}
