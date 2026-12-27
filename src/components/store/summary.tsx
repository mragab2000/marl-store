"use client";
import { useState, type ReactNode } from "react";
import { Button, cx } from "@/components/ui";
import { formatExact } from "@/lib/format";
import type { Quote } from "@/server/cart";
import { useCart } from "@/store/cart";

export function PromoForm({ quote, loading }: { quote: Quote | null; loading: boolean }) {
  const { promoCode, setPromo } = useCart();
  const [text, setText] = useState("");
  if (quote?.promo && promoCode) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-md bg-[#e8f3e9] px-4 py-3 text-sm text-good">
        <span><strong>{quote.promo.code}</strong> applied</span>
        <button type="button" className="underline underline-offset-4" onClick={() => setPromo("")}>Remove code</button>
      </div>
    );
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); setPromo(text.trim().toUpperCase()); }}>
      <label htmlFor="promo" className="mb-1.5 block text-sm font-semibold">Promo code</label>
      <div className="flex gap-2">
        <input id="promo" value={text} onChange={(e) => { setText(e.target.value); if (promoCode) setPromo(""); }} maxLength={30} autoComplete="off" autoCapitalize="characters" className="field uppercase" aria-invalid={!!(promoCode && quote?.promoError)} aria-describedby="promo-message" />
        <Button type="submit" variant="secondary" disabled={!text.trim() || (loading && !!promoCode)}>Apply</Button>
      </div>
      <p id="promo-message" aria-live="polite" className="mt-1.5 text-sm font-medium text-bad empty:hidden">{promoCode && !loading ? quote?.promoError : ""}</p>
    </form>
  );
}

export function Totals({ subtotalCents, discountCents, shippingCents, totalCents, code, busy, estimate }: { subtotalCents: number; discountCents: number; shippingCents: number; totalCents: number; code?: string | null; busy?: boolean; estimate?: boolean }) {
  const row = (label: ReactNode, value: string) => <div className="flex justify-between"><dt>{label}</dt><dd className="tabular-nums">{value}</dd></div>;
  return (
    <dl aria-busy={busy} className={cx("grid gap-2 text-[15px] transition-opacity", busy && "opacity-50")}>
      {row("Subtotal", formatExact(subtotalCents))}
      {discountCents > 0 && row(<>Discount{code && ` (${code})`}</>, `−${formatExact(discountCents)}`)}
      {row(estimate ? "Standard shipping" : "Shipping", shippingCents ? formatExact(shippingCents) : "Free")}
      <div className="mt-2 flex justify-between border-t border-line pt-4 text-xl font-semibold"><dt>Total</dt><dd data-testid="total" className="tabular-nums">{formatExact(totalCents)}</dd></div>
    </dl>
  );
}
