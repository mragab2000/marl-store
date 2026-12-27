"use client";
import { ButtonLink, EmptyState, Notice, Skeleton } from "@/components/ui";
import { FreeShippingMeter } from "./cart-drawer";
import { CartLines } from "./cart-lines";
import { PromoForm, Totals } from "./summary";
import { useQuote } from "./use-quote";

export function CartView() {
  const { quote, lines, notices, error, loading, ready } = useQuote();
  if (!ready) return <Skeleton className="h-72" />;
  return (
    <div className="grid gap-4">
      {notices.map((n) => <Notice key={n} tone="warn">{n}</Notice>)}
      {error && <Notice>{error}</Notice>}
      {lines.length === 0 ? (
        <EmptyState title="Your bag is empty" action={<ButtonLink href="/shop">Browse everything</ButtonLink>}>Things you add will wait for you here.</EmptyState>
      ) : (
        <div className="grid items-start gap-10 lg:grid-cols-[1fr_24rem] lg:gap-16">
          <div className="border-y border-line"><CartLines lines={lines} /></div>
          <section aria-label="Order summary" className="grid gap-6 bg-mist p-6 lg:sticky lg:top-24">
            <FreeShippingMeter subtotal={(quote?.subtotalCents ?? 0) - (quote?.discountCents ?? 0)} />
            <PromoForm quote={quote} loading={loading} />
            {quote ? <Totals {...quote} code={quote.promo?.code} busy={loading} estimate /> : <Skeleton className="h-28" />}
            <ButtonLink href="/checkout" size="lg">Check out</ButtonLink>
          </section>
        </div>
      )}
    </div>
  );
}
