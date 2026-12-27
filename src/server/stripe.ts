import "server-only";
import Stripe from "stripe";
import { env } from "@/lib/env";
import { UserError } from "./action";

let client: Stripe | undefined;

export function stripe() {
  if (client) return client;
  const key = env().STRIPE_SECRET_KEY;
  if (!key || key.includes("replace_me")) {
    console.error("[stripe] STRIPE_SECRET_KEY is missing. Add your test key to .env.");
    throw new UserError("Card payments aren’t set up on this store yet.");
  }
  // Automated tests point this at a local stand-in. Ignored unless the key is a test key.
  const base = key.startsWith("sk_test_") && process.env.STRIPE_API_BASE ? new URL(process.env.STRIPE_API_BASE) : null;
  client = new Stripe(key, {
    appInfo: { name: "marl-store" },
    maxNetworkRetries: 2,
    ...(base && { host: base.hostname, port: Number(base.port), protocol: base.protocol === "http:" ? "http" : "https" }),
  });
  return client;
}
