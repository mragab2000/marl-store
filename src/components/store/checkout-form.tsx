"use client";
import { Lock } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState, type ComponentProps, type FormEvent } from "react";
import { Button, ButtonLink, EmptyState, Field, Notice, Skeleton } from "@/components/ui";
import { formatExact } from "@/lib/format";
import { SHIPPING, shippingCost, type ShippingKey } from "@/lib/shipping";
import type { CartInput } from "@/lib/validation";
import { placeOrder } from "@/server/actions/shop";
import { AddressFields, type AddressValues } from "./address-fields";
import { PromoForm, Totals } from "./summary";
import { useQuote } from "./use-quote";

type Saved = AddressValues & { id: string };

export function CheckoutForm({ user, addresses, cancelled }: { user: { name: string; email: string } | null; addresses: Saved[]; cancelled: boolean }) {
  const [method, setMethod] = useState<ShippingKey>("STANDARD");
  const [selected, setSelected] = useState(addresses[0]?.id ?? "new");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState("");
  const [paying, setPaying] = useState(false);
  const { quote, lines, notices, error, loading, ready } = useQuote(method);

  if (!ready) return <Skeleton className="h-96" />;
  if (lines.length === 0) return <EmptyState title="Your bag is empty" action={<ButtonLink href="/shop">Browse everything</ButtonLink>}>Add something before checking out.</EmptyState>;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!quote || loading) return;
    const form = new FormData(e.currentTarget);
    const get = (k: string) => String(form.get(k) ?? "");
    const saved = addresses.find((a) => a.id === selected);
    const address = saved ? { ...saved, id: undefined } : { fullName: get("fullName"), line1: get("line1"), line2: get("line2"), city: get("city"), region: get("region"), postalCode: get("postalCode"), country: get("country"), phone: get("phone") };
    setPaying(true); setFailure(""); setErrors({});
    const result = await placeOrder({
      email: get("email"), address: address as Parameters<typeof placeOrder>[0]["address"], shippingMethod: method, promoCode: quote.promo?.code ?? "", saveAddress: form.get("save") === "on",
      items: quote.lines.map(({ variantId, quantity }) => ({ variantId, quantity })) as CartInput, expectedTotalCents: quote.totalCents,
    }).catch(() => ({ ok: false as const, error: "We couldn’t reach the store. Check your connection and try again.", fields: undefined }));
    if (result.ok) return window.location.assign(result.data.url); // Stay in the "opening" state until the page changes.
    setPaying(false); setFailure(result.error); setErrors(result.fields ?? {});
    document.getElementById("checkout-problem")?.scrollIntoView({ block: "center" });
  }

  const discounted = (quote?.subtotalCents ?? 0) - (quote?.discountCents ?? 0);
  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1fr_26rem] lg:gap-16">
      <form id="checkout" onSubmit={submit} className="grid gap-10">
        <div id="checkout-problem" className="grid gap-3 empty:hidden">
          {cancelled && !failure && <Notice tone="info">You left the payment page, so nothing was charged. Your bag is still here.</Notice>}
          {notices.map((n) => <Notice key={n} tone="warn">{n}</Notice>)}
          {(failure || error) && <Notice>{failure || error}</Notice>}
        </div>
        <section>
          <h2 className="mb-5 text-2xl">Contact</h2>
          <Field label="Email" name="email" type="email" autoComplete="email" required maxLength={254} defaultValue={user?.email} error={errors.email} hint={user ? undefined : <>Already have an account? <Link href="/login?next=/checkout" className="font-semibold text-ink underline underline-offset-4">Sign in</Link></>} />
        </section>
        <section>
          <h2 className="mb-5 text-2xl">Delivery address</h2>
          {addresses.length > 0 && (
            <fieldset className="mb-5 grid gap-2">
              <legend className="sr-only">Choose an address</legend>
              {addresses.map((a) => <Choice key={a.id} name="addressChoice" checked={selected === a.id} onChange={() => setSelected(a.id)}><strong className="font-semibold">{a.fullName}</strong><span className="block text-soft">{[a.line1, a.line2, a.city, a.region, a.postalCode].filter(Boolean).join(", ")}</span></Choice>)}
              <Choice name="addressChoice" checked={selected === "new"} onChange={() => setSelected("new")}>Use a different address</Choice>
            </fieldset>
          )}
          {selected === "new" && (
            <>
              <AddressFields defaults={{ fullName: user?.name }} errors={errors} prefix="address." />
              {user && <label className="mt-5 flex cursor-pointer items-center gap-3"><input type="checkbox" name="save" defaultChecked className="size-5 accent-wine" />Save this address to my account</label>}
            </>
          )}
        </section>
        <fieldset>
          <legend className="mb-5 font-display text-2xl font-semibold tracking-tight">Delivery speed</legend>
          <div className="grid gap-2">
            {(Object.keys(SHIPPING) as ShippingKey[]).map((key) => {
              const cost = quote && key === method ? quote.shippingCents : shippingCost(key, discounted, quote?.promo != null && quote.shippingCents === 0 && method === "STANDARD");
              return <Choice key={key} name="method" checked={method === key} onChange={() => setMethod(key)}><span className="flex justify-between"><span><strong className="font-semibold">{SHIPPING[key].label}</strong><span className="block text-soft">{SHIPPING[key].detail}</span></span><span className="font-semibold">{cost ? formatExact(cost) : "Free"}</span></span></Choice>;
            })}
          </div>
        </fieldset>
      </form>
      <section aria-label="Order summary" className="grid gap-6 bg-mist p-6 lg:sticky lg:top-24">
        <ul className="grid gap-4">
          {lines.map((l) => (
            <li key={l.variantId} className="flex items-center gap-4 text-[15px]">
              <span className="relative h-18 w-14 shrink-0 bg-white">{l.imageUrl && <Image src={l.imageUrl} alt="" fill sizes="56px" className="object-cover" />}</span>
              <span className="flex-1"><span className="block font-semibold">{l.name}</span><span className="text-sm text-soft">{[l.label, `Quantity ${l.quantity}`].filter(Boolean).join(". ")}</span></span>
              <span className="tabular-nums">{formatExact(l.unitPriceCents * l.quantity)}</span>
            </li>
          ))}
        </ul>
        <PromoForm quote={quote} loading={loading} />
        {quote && <Totals {...quote} code={quote.promo?.code} busy={loading} />}
        <Button type="submit" form="checkout" size="lg" disabled={paying || loading || !quote}><Lock size={17} aria-hidden />{paying ? "Opening secure payment…" : "Continue to payment"}</Button>
        <p className="text-sm text-soft">You’ll pay on Stripe’s secure page. We never see your card number.</p>
      </section>
    </div>
  );
}

function Choice({ children, ...props }: ComponentProps<"input">) {
  return <label className="flex cursor-pointer gap-3.5 rounded-md border border-[#a98f96] p-4 has-checked:border-wine has-checked:bg-mist has-checked:ring-1 has-checked:ring-wine has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-wine"><input type="radio" className="mt-0.5 size-5 shrink-0 accent-wine" {...props} /><span className="flex-1 text-[15px]">{children}</span></label>;
}
