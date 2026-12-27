import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { calculateTotals } from "@/lib/pricing";
import { adjustableStock, address } from "./helpers";
import { advanceOrder, applySession, cancelUnpaidOrder, createOrder, markPaid, refundOrder, releaseStaleOrders } from "@/server/orders";
import { stripe } from "@/server/stripe";
import { STAND_IN } from "../test-env";

let variantId = "", price = 0, productId = "", adminId = "";
const stock = async () => (await db.productVariant.findUniqueOrThrow({ where: { id: variantId } })).stock;
const input = (quantity: number, over: Record<string, unknown> = {}) => ({
  email: "buyer@test.example", address, shippingMethod: "STANDARD" as const, promoCode: "", saveAddress: false, items: [{ variantId, quantity }], expectedTotalCents: calculateTotals(price * quantity, null, "STANDARD").totalCents, ...over,
});
const latest = () => db.order.findFirstOrThrow({ orderBy: { createdAt: "desc" }, include: { items: true, movements: true, events: true } });

beforeEach(async () => {
  ({ variantId, price, productId } = await adjustableStock(10));
  adminId = (await db.user.findFirstOrThrow({ where: { role: "ADMIN" } })).id;
});
afterAll(() => db.$disconnect());

describe("stock", () => {
  it("never oversells when 12 people buy the last 5 at once", async () => {
    await db.productVariant.update({ where: { id: variantId }, data: { stock: 5 } });
    const results = await Promise.allSettled(Array.from({ length: 12 }, () => createOrder(input(1), null)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(5);
    expect(await stock()).toBe(0);
    for (const r of results) if (r.status === "rejected") expect(String(r.reason.message)).toMatch(/sold out/);
  });

  it("holds stock while unpaid, then gives it back once when cancelled", async () => {
    await createOrder(input(3), null);
    expect(await stock()).toBe(7);
    const order = await latest();
    expect(await cancelUnpaidOrder(order.id, "test")).toBe(true);
    expect(await cancelUnpaidOrder(order.id, "test")).toBe(false);
    expect(await stock()).toBe(10);
    expect((await db.stockMovement.aggregate({ where: { orderId: order.id }, _sum: { delta: true } }))._sum.delta).toBe(0);
    expect((await stripe().checkout.sessions.retrieve(order.stripeSessionId!)).status).toBe("expired");
  });

  it("frees orders whose payment window closed", async () => {
    await createOrder(input(2), null);
    const order = await latest();
    await db.order.update({ where: { id: order.id }, data: { createdAt: new Date(Date.now() - 3_600_000) } });
    expect(await releaseStaleOrders(50)).toBeGreaterThanOrEqual(1);
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("CANCELLED");
    expect(await stock()).toBe(10);
  });
});

describe("checkout", () => {
  it("refuses a total that doesn't match current prices", async () => {
    await expect(createOrder(input(1, { expectedTotalCents: 1 }), null)).rejects.toThrow(/Prices changed/);
    expect(await stock()).toBe(10);
  });
  it("refuses hidden products", async () => {
    await db.product.update({ where: { id: productId }, data: { status: "DRAFT" } });
    await expect(createOrder(input(1), null)).rejects.toThrow(/no longer sold/);
  });
  it("limits promo code uses under load and returns the use on cancel", async () => {
    await db.promoCode.upsert({ where: { code: "ONCE" }, create: { code: "ONCE", type: "PERCENT", value: 10, maxRedemptions: 1 }, update: { redemptions: 0 } });
    const total = calculateTotals(price, { type: "PERCENT", value: 10 }, "STANDARD").totalCents;
    const results = await Promise.allSettled(Array.from({ length: 5 }, () => createOrder(input(1, { promoCode: "ONCE", expectedTotalCents: total }), null)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await stock()).toBe(9);
    const order = await latest();
    const session = await stripe().checkout.sessions.retrieve(order.stripeSessionId!);
    expect(session.amount_total).toBe(total);
    await cancelUnpaidOrder(order.id, "test");
    expect((await db.promoCode.findUniqueOrThrow({ where: { code: "ONCE" } })).redemptions).toBe(0);
  });
  it("completes an order with nothing to pay, without Stripe", async () => {
    await db.promoCode.upsert({ where: { code: "FREEBIE" }, create: { code: "FREEBIE", type: "PERCENT", value: 100 }, update: {} });
    // Shipping still applies to a 100% code, so take the price itself to zero.
    await db.promoCode.update({ where: { code: "FREEBIE" }, data: { type: "FREE_SHIPPING" } });
    await db.productVariant.update({ where: { id: variantId }, data: { priceCents: 0 } });
    await createOrder(input(1, { promoCode: "FREEBIE", expectedTotalCents: 0 }), null);
    expect(await latest()).toMatchObject({ status: "PAID", stripeSessionId: null });
  });
  it("undoes everything when Stripe can't open a session", async () => {
    const original = stripe().checkout.sessions.create;
    stripe().checkout.sessions.create = (() => Promise.reject(new Error("offline"))) as typeof original;
    await expect(createOrder(input(4), null)).rejects.toThrow(/haven’t been charged/);
    stripe().checkout.sessions.create = original;
    expect(await stock()).toBe(10);
    expect((await latest()).status).toBe("CANCELLED");
  });
});

describe("payment and refunds", () => {
  const pay = async (quantity: number) => {
    await createOrder(input(quantity), null);
    const order = await latest();
    await fetch(`http://localhost:${STAND_IN}/pay/${order.stripeSessionId}/confirm`, { method: "POST", redirect: "manual" });
    return { order, session: await stripe().checkout.sessions.retrieve(order.stripeSessionId!) };
  };

  it("marks an order paid once, even when told several times together", async () => {
    const { order, session } = await pay(2);
    const before = (await db.product.findUniqueOrThrow({ where: { id: productId } })).unitsSold;
    const results = await Promise.all([applySession(session), applySession(session), applySession(session)]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect((await db.product.findUniqueOrThrow({ where: { id: productId } })).unitsSold).toBe(before + 2);
    expect(await db.orderEvent.count({ where: { orderId: order.id, status: "PAID" } })).toBe(1);
  });
  it("won't accept a different amount", async () => {
    const { order, session } = await pay(1);
    expect(await applySession({ ...session, amount_total: 1 })).toBe(false);
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING");
  });
  it("keeps an order that was paid just before someone cancelled it", async () => {
    const { order } = await pay(1);
    expect(await cancelUnpaidOrder(order.id, "too late")).toBe(false);
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PAID");
    expect(await stock()).toBe(9);
  });
  it("refunds once and restocks once", async () => {
    const { order, session } = await pay(3);
    await applySession(session);
    const refundsBefore = (await (await fetch(`http://localhost:${STAND_IN}/_test/state`)).json()).refunds.length;
    const results = await Promise.allSettled([refundOrder(order.id, true, adminId), refundOrder(order.id, true, adminId)]);
    expect(results.some((r) => r.status === "fulfilled")).toBe(true);
    expect(await stock()).toBe(10);
    expect((await (await fetch(`http://localhost:${STAND_IN}/_test/state`)).json()).refunds.length).toBe(refundsBefore + 1);
    await expect(refundOrder(order.id, true, adminId)).rejects.toThrow(/can’t be refunded/);
  });
  it("only moves orders forwards", async () => {
    const { order, session } = await pay(1);
    await applySession(session);
    await advanceOrder(order.id, "SHIPPED", { carrier: "DHL", trackingNumber: "T1" }, adminId);
    await expect(advanceOrder(order.id, "PROCESSING", { carrier: "", trackingNumber: "" }, adminId)).rejects.toThrow(/has changed/);
    await advanceOrder(order.id, "DELIVERED", { carrier: "", trackingNumber: "" }, adminId);
    expect(await db.order.findUniqueOrThrow({ where: { id: order.id } })).toMatchObject({ status: "DELIVERED", trackingNumber: "T1" });
    expect(await markPaid(order.id, null)).toBe(false);
  });
});
