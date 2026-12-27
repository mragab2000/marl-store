import Link from "next/link";
import { EmptyRow, FilterBar, FilterSelect, PageHead, Pager, pageOf, param, Table, Td, Th, type Params } from "@/components/admin/kit";
import { statusLabel, StatusBadge } from "@/components/ui";
import { ConfirmButton } from "@/components/ui/confirm";
import { OrderStatus, type Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { formatDateTime, formatExact, formatNumber } from "@/lib/format";
import { releaseExpired } from "@/server/actions/admin";
import { requireAdmin } from "@/server/auth";

export const metadata = { title: "Orders" };
const PER_PAGE = 25;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdmin();
  const p = await searchParams;
  const q = param(p, "q"), status = param(p, "status"), page = pageOf(p);
  const where: Prisma.OrderWhereInput = {
    ...(q && { OR: [{ number: { contains: q } }, { email: { contains: q } }, { shipName: { contains: q } }] }), ...(status in OrderStatus && { status: status as OrderStatus }),
  };
  const [total, rows] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE, include: { items: { select: { quantity: true } } } }),
  ]);
  return (
    <>
      <PageHead title="Orders"><ConfirmButton variant="secondary" label="Release abandoned stock" title="Release stock from abandoned orders?" body="Cancels unpaid orders whose payment window has closed and puts their items back in stock. This also happens by itself whenever someone checks out." confirm="Release stock" action={releaseExpired} /></PageHead>
      <FilterBar q={q} placeholder="Order number, name or email"><FilterSelect name="status" label="Status" value={status} options={[["", "Any status"], ...Object.values(OrderStatus).map((s) => [s, statusLabel(s)] as [string, string])]} /></FilterBar>
      <Table label="Orders" head={<><Th>Order</Th><Th>Customer</Th><Th>Placed</Th><Th>Status</Th><Th className="text-right">Items</Th><Th className="text-right">Total</Th></>}>
        {rows.length === 0 && <EmptyRow span={6}>No orders match.</EmptyRow>}
        {rows.map((o) => (
          <tr key={o.id}>
            <Td><Link href={`/admin/orders/${o.id}`} className="font-semibold whitespace-nowrap underline underline-offset-4">{o.number}</Link></Td><Td>{o.shipName}<span className="block text-sm text-soft">{o.email}</span></Td>
            <Td className="whitespace-nowrap text-soft">{formatDateTime(o.createdAt)}</Td><Td><StatusBadge status={o.status} /></Td><Td className="text-right tabular-nums">{formatNumber(o.items.reduce((n, i) => n + i.quantity, 0))}</Td><Td className="text-right tabular-nums">{formatExact(o.totalCents)}</Td>
          </tr>
        ))}
      </Table>
      <Pager path="/admin/orders" params={{ q, status }} page={page} total={total} perPage={PER_PAGE} />
    </>
  );
}
