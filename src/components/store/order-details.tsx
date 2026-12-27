import Image from "next/image";
import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { StatusBadge } from "@/components/ui";
import { formatDate, formatExact } from "@/lib/format";
import { countryName, SHIPPING } from "@/lib/shipping";
import { Totals } from "./summary";

export const orderInclude = { items: { include: { product: { select: { slug: true, status: true } } } } } satisfies Prisma.OrderInclude;
export type FullOrder = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

const STEPS = ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"] as const;
const STEP_NAMES = ["Paid", "Preparing", "Shipped", "Delivered"];

export function OrderDetails({ order: o }: { order: FullOrder }) {
  const step = STEPS.indexOf(o.status as (typeof STEPS)[number]);
  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1fr_24rem] lg:gap-16">
      <div>
        <p className="mb-6 flex flex-wrap items-center gap-3"><StatusBadge status={o.status} /><span className="text-soft">Placed {formatDate(o.createdAt)}</span></p>
        {step >= 0 && (
          <ol className="mb-8 grid grid-cols-4 gap-1.5 text-sm" aria-label="Order progress">
            {STEP_NAMES.map((name, i) => <li key={name} aria-current={i === step ? "step" : undefined} className={i <= step ? "font-semibold" : "text-soft"}><span aria-hidden className={`mb-2 block h-1.5 ${i <= step ? "bg-wine" : "bg-line"}`} />{name}</li>)}
          </ol>
        )}
        {o.trackingNumber && <p className="mb-8 bg-mist p-4">Tracking number{o.carrier && ` (${o.carrier})`}: <strong>{o.trackingNumber}</strong></p>}
        <ul className="divide-y divide-line border-y border-line">
          {o.items.map((i) => (
            <li key={i.id} className="flex gap-4 py-5">
              <span className="relative h-28 w-[5.6rem] shrink-0 bg-mist">{i.imageUrl && <Image src={i.imageUrl} alt="" fill sizes="90px" className="object-cover" />}</span>
              <div className="flex-1">
                <p className="font-semibold">{i.product?.status === "ACTIVE" ? <Link href={`/product/${i.product.slug}`} className="hover:underline">{i.name}</Link> : i.name}</p>
                <p className="text-sm text-soft">{i.variantLabel}</p><p className="mt-2 text-sm">Quantity {i.quantity}</p>
              </div>
              <p className="font-semibold tabular-nums">{formatExact(i.unitPriceCents * i.quantity)}</p>
            </li>
          ))}
        </ul>
      </div>
      <aside className="grid gap-7 bg-mist p-6">
        <Totals {...o} code={o.promoCodeText} />
        <div><h2 className="mb-1.5 text-lg">Delivering to</h2>
          <address className="leading-relaxed not-italic">{[o.shipName, o.shipLine1, o.shipLine2, [o.shipCity, o.shipRegion, o.shipPostalCode].filter(Boolean).join(" "), countryName(o.shipCountry)].filter(Boolean).map((line, i) => <span key={i} className="block">{line}</span>)}</address>
          <p className="mt-2 text-soft">{SHIPPING[o.shippingMethod].label} delivery, {SHIPPING[o.shippingMethod].detail}</p>
        </div>
        <div><h2 className="mb-1.5 text-lg">Updates go to</h2><p className="break-words">{o.email}</p></div>
      </aside>
    </div>
  );
}
