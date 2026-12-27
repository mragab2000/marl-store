import { shippingCost, type ShippingKey } from "./shipping";

export type PromoRule = {
  code: string;
  type: "PERCENT" | "FIXED" | "FREE_SHIPPING";
  value: number;
  minSubtotalCents: number;
  maxRedemptions: number | null;
  redemptions: number;
  startsAt: Date | null;
  endsAt: Date | null;
  isActive: boolean;
};

/** Returns why a code can't be used, or null when it can. */
export function promoProblem(promo: PromoRule | null, subtotalCents: number, now = new Date()): string | null {
  if (!promo || !promo.isActive || (promo.startsAt && promo.startsAt > now)) return "That code isn’t valid.";
  if (promo.endsAt && promo.endsAt < now) return "That code has expired.";
  if (promo.maxRedemptions !== null && promo.redemptions >= promo.maxRedemptions) return "That code has been fully used.";
  if (subtotalCents < promo.minSubtotalCents) {
    return `Spend $${((promo.minSubtotalCents - subtotalCents) / 100).toFixed(2)} more to use this code.`;
  }
  return null;
}

/** The one place totals are calculated. Everything is in cents. */
export function calculateTotals(subtotalCents: number, promo: Pick<PromoRule, "type" | "value"> | null, method: ShippingKey) {
  let discountCents = 0;
  if (promo?.type === "PERCENT") discountCents = Math.round((subtotalCents * promo.value) / 100);
  if (promo?.type === "FIXED") discountCents = promo.value;
  discountCents = Math.min(discountCents, subtotalCents);
  const shippingCents = subtotalCents === 0 ? 0 : shippingCost(method, subtotalCents - discountCents, promo?.type === "FREE_SHIPPING");
  return { subtotalCents, discountCents, shippingCents, totalCents: subtotalCents - discountCents + shippingCents };
}
