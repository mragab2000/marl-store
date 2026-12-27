import type Stripe from "stripe";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { applySession, markRefunded } from "@/server/orders";
import { stripe } from "@/server/stripe";

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const secret = env().STRIPE_WEBHOOK_SECRET;
  if (!signature || !secret) return new Response("Missing signature", { status: 400 });

  let event: Stripe.Event;
  try {
    // The signature covers the raw bytes, so the body must not be parsed first.
    event = stripe().webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  // Any error below returns a 500, and Stripe retries. Every handler is safe to repeat.
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
    case "checkout.session.expired":
      await applySession(event.data.object);
      break;
    case "charge.refunded": {
      const charge = event.data.object;
      const intent = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
      // Partial refunds made in the Stripe dashboard don't close the order.
      if (charge.refunded && intent) {
        const order = await db.order.findUnique({ where: { stripePaymentIntentId: intent }, select: { id: true } });
        if (order) await markRefunded(order.id, "Refunded in Stripe");
      }
      break;
    }
  }
  return Response.json({ received: true });
}
