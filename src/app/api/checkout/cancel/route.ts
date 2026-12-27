import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { cancelUnpaidOrder } from "@/server/orders";

/** Stripe sends shoppers here when they go back without paying. Frees the stock and returns them to checkout. */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const order = token ? await db.order.findUnique({ where: { accessToken: token }, select: { id: true } }) : null;
  if (order) {
    try {
      await cancelUnpaidOrder(order.id, "Shopper left the payment page");
    } catch (error) {
      console.error("[checkout] Could not cancel", error);
    }
    const now = await db.order.findUnique({ where: { id: order.id }, select: { status: true } });
    if (now && now.status !== "CANCELLED" && now.status !== "PENDING") return NextResponse.redirect(`${env().APP_URL}/order/${token}`);
  }
  return NextResponse.redirect(`${env().APP_URL}/checkout?cancelled=1`);
}
