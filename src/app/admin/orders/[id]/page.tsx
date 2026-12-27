import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead, Panel } from "@/components/admin/kit";
import { CancelOrder, RefundButton, StatusForm } from "@/components/admin/order-actions";
import { Totals } from "@/components/store/summary";
import { StatusBadge, statusLabel } from "@/components/ui";
import { db } from "@/lib/db";
import { formatDateTime, formatExact } from "@/lib/format";
import { countryName, SHIPPING } from "@/lib/shipping";
import { requireAdmin } from "@/server/auth";
import { NEXT_STATUS } from "@/server/orders";

export const metadata = { title: "Order" };

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const o = await db.order.findUnique({ where: { id: (await params).id }, include: { items: true, events: { orderBy: { createdAt: "desc" }, include: { actor: { select: { name: true } } } }, user: { select: { id: true, name: true } } } });
  if (!o) notFound();
  const next = NEXT_STATUS[o.status] ?? [];
  const refundable = ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"].includes(o.status);
  return (
    <>
      <PageHead title={<span className="flex flex-wrap items-center gap-3">{o.number} <StatusBadge status={o.status} /></span>} back={{ href: "/admin/orders", label: "All orders" }}>{o.status === "PENDING" && <CancelOrder orderId={o.id} />}</PageHead>
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_320px]">
        <div className="grid gap-5">
          <Panel title="Items">
            <ul className="divide-y divide-line">
              {o.items.map((i) => (
                <li key={i.id} className="flex items-center gap-4 py-3 first:pt-0"><span className="relative h-16 w-13 shrink-0 bg-mist">{i.imageUrl && <Image src={i.imageUrl} alt="" fill sizes="52px" className="object-cover" />}</span>
                  <span className="flex-1 text-[15px]"><span className="block font-semibold">{i.productId ? <Link href={`/admin/products/${i.productId}`} className="hover:underline">{i.name}</Link> : i.name}</span><span className="text-soft">{[i.variantLabel, i.sku].filter(Boolean).join(", ")}</span></span>
                  <span className="text-[15px] tabular-nums">{i.quantity} × {formatExact(i.unitPriceCents)}</span><span className="w-20 text-right font-semibold tabular-nums">{formatExact(i.quantity * i.unitPriceCents)}</span></li>
              ))}
            </ul>
            <div className="mt-4 ml-auto max-w-xs"><Totals {...o} code={o.promoCodeText} /></div>
          </Panel>
          <Panel title="History">
            <ol className="grid gap-3 text-[15px]">{o.events.map((e) => <li key={e.id} className="grid grid-cols-[1fr_auto] gap-x-4"><span><strong className="font-semibold">{statusLabel(e.status)}</strong>{e.note && <span className="text-soft">: {e.note}</span>}{e.actor && <span className="text-soft"> by {e.actor.name}</span>}</span><span className="text-sm text-soft">{formatDateTime(e.createdAt)}</span></li>)}</ol>
          </Panel>
        </div>
        <div className="grid gap-5">
          {(next.length > 0 || refundable) && <Panel title="Update"><div className="grid gap-5">{next.length > 0 && <StatusForm key={o.status} orderId={o.id} next={next} />}{refundable && <RefundButton orderId={o.id} amount={formatExact(o.totalCents)} suggestRestock={o.status === "PAID" || o.status === "PROCESSING"} />}</div></Panel>}
          <Panel title="Customer"><p className="text-[15px]">{o.user ? <Link href={`/admin/customers/${o.user.id}`} className="font-semibold underline underline-offset-4">{o.user.name}</Link> : <span className="text-soft">Guest checkout</span>}<br /><a href={`mailto:${o.email}`} className="break-all hover:underline">{o.email}</a></p></Panel>
          <Panel title="Deliver to">
            <address className="text-[15px] leading-relaxed not-italic">{[o.shipName, o.shipLine1, o.shipLine2, [o.shipCity, o.shipRegion, o.shipPostalCode].filter(Boolean).join(" "), countryName(o.shipCountry), o.shipPhone].filter(Boolean).map((l, i) => <span key={i} className="block">{l}</span>)}</address>
            <p className="mt-2 text-[15px] text-soft">{SHIPPING[o.shippingMethod].label} delivery</p>{o.trackingNumber && <p className="mt-2 text-[15px]">{o.carrier || "Tracking"}: <strong>{o.trackingNumber}</strong></p>}
          </Panel>
          {o.stripePaymentIntentId && <Panel title="Payment"><p className="text-sm break-all text-soft">{o.stripePaymentIntentId}</p></Panel>}
        </div>
      </div>
    </>
  );
}
