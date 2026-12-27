import Link from "next/link";
import { notFound } from "next/navigation";
import { CustomerActions } from "@/components/admin/customer-actions";
import { EmptyRow, PageHead, Panel, Table, Td, Th } from "@/components/admin/kit";
import { Badge, StatusBadge } from "@/components/ui";
import { db } from "@/lib/db";
import { formatDate, formatExact } from "@/lib/format";
import { countryName } from "@/lib/shipping";
import { requireAdmin } from "@/server/auth";

export const metadata = { title: "Customer" };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const u = await db.user.findUnique({ where: { id: (await params).id }, select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true, lastLoginAt: true, addresses: { orderBy: { isDefault: "desc" }, take: 1 }, orders: { orderBy: { createdAt: "desc" }, take: 50 } } });
  if (!u) notFound();
  const paid = u.orders.filter((o) => o.paidAt && o.status !== "REFUNDED");
  const a = u.addresses[0];
  return (
    <>
      <PageHead title={<span className="flex flex-wrap items-center gap-3">{u.name}{u.role === "ADMIN" && <Badge className="bg-[#e6eefb] text-[#1f3f9a]">Administrator</Badge>}{!u.isActive && <Badge className="bg-[#fdeceb] text-bad">Suspended</Badge>}</span>} back={{ href: "/admin/customers", label: "All customers" }}>
        {u.id === admin.id ? <p className="text-sm text-soft">This is you. <Link href="/account/settings" className="underline underline-offset-4">Edit your details</Link></p> : <CustomerActions id={u.id} name={u.name} isAdmin={u.role === "ADMIN"} isActive={u.isActive} />}
      </PageHead>
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_300px]">
        <Table label="Orders" head={<><Th>Order</Th><Th>Placed</Th><Th>Status</Th><Th className="text-right">Total</Th></>}>
          {u.orders.length === 0 && <EmptyRow span={4}>No orders yet.</EmptyRow>}
          {u.orders.map((o) => <tr key={o.id}><Td><Link href={`/admin/orders/${o.id}`} className="font-semibold underline underline-offset-4">{o.number}</Link></Td><Td className="text-soft">{formatDate(o.createdAt)}</Td><Td><StatusBadge status={o.status} /></Td><Td className="text-right tabular-nums">{formatExact(o.totalCents)}</Td></tr>)}
        </Table>
        <Panel title="Details">
          <dl className="grid gap-3 text-[15px] [&_dt]:text-sm [&_dt]:text-soft">
            <div><dt>Email</dt><dd className="break-all">{u.email}</dd></div><div><dt>Joined</dt><dd>{formatDate(u.createdAt)}</dd></div><div><dt>Last signed in</dt><dd>{u.lastLoginAt ? formatDate(u.lastLoginAt) : "Never"}</dd></div>
            <div><dt>Spent, latest 50 orders</dt><dd>{formatExact(paid.reduce((n, o) => n + o.totalCents, 0))}</dd></div>{a && <div><dt>Address</dt><dd>{[a.line1, a.city, a.region, a.postalCode, countryName(a.country)].filter(Boolean).join(", ")}</dd></div>}
          </dl>
        </Panel>
      </div>
    </>
  );
}
