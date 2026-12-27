import Link from "next/link";
import { EmptyRow, FilterBar, FilterSelect, PageHead, Pager, pageOf, param, Table, Td, Th, type Params } from "@/components/admin/kit";
import { Badge } from "@/components/ui";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { formatDate, formatExact } from "@/lib/format";
import { requireAdmin } from "@/server/auth";

export const metadata = { title: "Customers" };
const PER_PAGE = 25;

export default async function CustomersPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdmin();
  const p = await searchParams;
  const q = param(p, "q"), show = param(p, "show"), page = pageOf(p);
  const where: Prisma.UserWhereInput = { ...(q && { OR: [{ name: { contains: q } }, { email: { contains: q } }] }), ...(show === "admins" && { role: "ADMIN" }), ...(show === "suspended" && { isActive: false }) };
  const [total, rows] = await Promise.all([db.user.count({ where }), db.user.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE, select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true } })]);
  const spend = new Map((await db.order.groupBy({ by: ["userId"], where: { userId: { in: rows.map((r) => r.id) }, paidAt: { not: null }, status: { not: "REFUNDED" } }, _sum: { totalCents: true }, _count: { _all: true } })).map((s) => [s.userId, s]));
  return (
    <>
      <PageHead title="Customers" />
      <FilterBar q={q} placeholder="Name or email"><FilterSelect name="show" label="Show" value={show} options={[["", "Everyone"], ["admins", "Administrators"], ["suspended", "Suspended"]]} /></FilterBar>
      <Table label="Customers" head={<><Th>Name</Th><Th>Joined</Th><Th className="text-right">Orders</Th><Th className="text-right">Spent</Th><Th>Account</Th></>}>
        {rows.length === 0 && <EmptyRow span={5}>No customers match.</EmptyRow>}
        {rows.map((u) => (
          <tr key={u.id}><Td><Link href={`/admin/customers/${u.id}`} className="font-semibold underline underline-offset-4">{u.name}</Link><span className="block text-sm text-soft">{u.email}</span></Td><Td className="whitespace-nowrap text-soft">{formatDate(u.createdAt)}</Td>
            <Td className="text-right tabular-nums">{spend.get(u.id)?._count._all ?? 0}</Td><Td className="text-right tabular-nums">{formatExact(spend.get(u.id)?._sum.totalCents ?? 0)}</Td>
            <Td><span className="flex gap-1.5">{u.role === "ADMIN" && <Badge className="bg-[#e6eefb] text-[#1f3f9a]">Administrator</Badge>}{!u.isActive ? <Badge className="bg-[#fdeceb] text-bad">Suspended</Badge> : u.role !== "ADMIN" && <Badge className="bg-mist text-soft">Active</Badge>}</span></Td></tr>
        ))}
      </Table>
      <Pager path="/admin/customers" params={{ q, show }} page={page} total={total} perPage={PER_PAGE} />
    </>
  );
}
