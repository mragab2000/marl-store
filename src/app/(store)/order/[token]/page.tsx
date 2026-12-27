import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClearBag, RefreshWhilePending } from "@/components/store/order-client";
import { OrderDetails, orderInclude } from "@/components/store/order-details";
import { ButtonLink, Notice } from "@/components/ui";
import { db } from "@/lib/db";
import { getUser } from "@/server/auth";
import { syncWithStripe } from "@/server/orders";

// The address contains the order's private token, so it is never sent to other sites or indexed.
export const metadata: Metadata = { title: "Your order", robots: { index: false }, referrer: "no-referrer" };

export default async function OrderPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ placed?: string }> }) {
  const where = { accessToken: (await params).token };
  const placed = (await searchParams).placed === "1";
  let order = await db.order.findUnique({ where, include: orderInclude });
  if (!order) notFound();
  if (await syncWithStripe(order)) order = (await db.order.findUnique({ where, include: orderInclude })) ?? order;
  const user = await getUser();
  const title = order.status === "PENDING" ? "We’re confirming your payment" : order.status === "CANCELLED" ? "This order was cancelled" : placed ? "Thanks, your order is in" : `Order ${order.number}`;

  return (
    <div className="wrap pt-10 lg:pt-14">
      {placed && order.paidAt && <ClearBag orderNumber={order.number} variantIds={order.items.flatMap((i) => i.variantId ?? [])} />}
      <h1 className="text-4xl lg:text-6xl">{title}</h1>
      <p className="mt-3 mb-8 text-lg text-soft">
        {order.status === "PENDING" ? "This usually takes a few seconds. The page updates by itself." : order.status === "CANCELLED" ? "You haven’t been charged." : placed ? `Order ${order.number}. We’ve sent a confirmation to ${order.email}.` : `Sent to ${order.email}`}
      </p>
      {order.status === "PENDING" && <RefreshWhilePending />}
      {placed && !user && <Notice tone="info" className="mb-8">Keep this page’s address to check on your order. It’s in your confirmation email too.</Notice>}
      <OrderDetails order={order} />
      <ButtonLink href="/shop" variant="secondary" className="mt-10">Keep shopping</ButtonLink>
    </div>
  );
}
