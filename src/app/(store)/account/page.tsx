import Image from "next/image";
import Link from "next/link";
import { ButtonLink, EmptyState, StatusBadge } from "@/components/ui";
import { db } from "@/lib/db";
import { formatDate, formatExact, pluralize } from "@/lib/format";
import { requireUser } from "@/server/auth";

const PER_PAGE = 10;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await requireUser();
  const page = Math.max(1, Math.trunc(Number((await searchParams).page)) || 1);
  const where = { userId: user.id, NOT: { status: "CANCELLED" as const, paidAt: null } };
  const [total, orders] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE, include: { items: { select: { id: true, imageUrl: true, quantity: true } } } }),
  ]);
  return (
    <>
      <h2 className="mb-5 text-2xl">Your orders</h2>
      {total === 0 ? <EmptyState title="No orders yet" action={<ButtonLink href="/shop">Browse everything</ButtonLink>}>Once you buy something, you can follow it here.</EmptyState> : (
        <ul className="divide-y divide-line border-y border-line">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/account/orders/${o.number}`} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-5 hover:bg-mist sm:px-3">
                <span className="flex -space-x-3">{o.items.slice(0, 3).map((i) => <span key={i.id} className="relative h-16 w-13 border-2 border-white bg-mist">{i.imageUrl && <Image src={i.imageUrl} alt="" fill sizes="52px" className="object-cover" />}</span>)}</span>
                <span className="flex-1"><span className="block font-semibold">{o.number}</span><span className="text-sm text-soft">{formatDate(o.createdAt)}, {pluralize(o.items.reduce((n, i) => n + i.quantity, 0), "item")}</span></span>
                <StatusBadge status={o.status} /><span className="w-24 text-right font-semibold tabular-nums">{formatExact(o.totalCents)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {total > PER_PAGE && <nav aria-label="Pages" className="mt-6 flex justify-between font-semibold">{page > 1 ? <Link href={`/account?page=${page - 1}`} className="underline underline-offset-4">Newer orders</Link> : <span />}{page * PER_PAGE < total && <Link href={`/account?page=${page + 1}`} className="underline underline-offset-4">Older orders</Link>}</nav>}
    </>
  );
}
