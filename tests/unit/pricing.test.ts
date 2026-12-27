import { describe, expect, it } from "vitest";
import { calculateTotals, promoProblem, type PromoRule } from "@/lib/pricing";

const promo = (over: Partial<PromoRule> = {}): PromoRule => ({ code: "X", type: "PERCENT", value: 10, minSubtotalCents: 0, maxRedemptions: null, redemptions: 0, startsAt: null, endsAt: null, isActive: true, ...over });

describe("calculateTotals", () => {
  it("adds shipping under the free limit", () => expect(calculateTotals(5000, null, "STANDARD")).toEqual({ subtotalCents: 5000, discountCents: 0, shippingCents: 700, totalCents: 5700 }));
  it("ships free from exactly $90", () => {
    expect(calculateTotals(9000, null, "STANDARD").shippingCents).toBe(0);
    expect(calculateTotals(8999, null, "STANDARD").shippingCents).toBe(700);
  });
  it("checks the free limit after the discount", () => expect(calculateTotals(9500, promo(), "STANDARD")).toMatchObject({ discountCents: 950, shippingCents: 700, totalCents: 9250 }));
  it("always charges for express", () => expect(calculateTotals(50000, promo({ type: "FREE_SHIPPING" }), "EXPRESS").shippingCents).toBe(1900));
  it("gives free standard shipping with a code", () => expect(calculateTotals(1000, promo({ type: "FREE_SHIPPING" }), "STANDARD").totalCents).toBe(1000));
  it("never discounts below zero", () => expect(calculateTotals(1000, promo({ type: "FIXED", value: 5000 }), "STANDARD")).toMatchObject({ discountCents: 1000, totalCents: 700 }));
  it("rounds percentages to a whole cent", () => expect(calculateTotals(3333, promo({ value: 15 }), "STANDARD").discountCents).toBe(500));
  it("costs nothing for an empty bag", () => expect(calculateTotals(0, null, "EXPRESS").totalCents).toBe(0));
});

describe("promoProblem", () => {
  const now = new Date("2026-06-01T00:00:00Z");
  it("accepts a working code", () => expect(promoProblem(promo(), 1000, now)).toBeNull());
  it.each([
    ["unknown", null, "valid"], ["switched off", promo({ isActive: false }), "valid"], ["not started", promo({ startsAt: new Date("2026-07-01") }), "valid"],
    ["expired", promo({ endsAt: new Date("2026-05-01") }), "expired"], ["used up", promo({ maxRedemptions: 5, redemptions: 5 }), "fully used"], ["under the minimum", promo({ minSubtotalCents: 2500 }), "$15.00 more"],
  ])("rejects a code that is %s", (_, rule, message) => expect(promoProblem(rule, 1000, now)).toContain(message));
});
