import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

export const RANGES = { "7": "Last 7 days", "30": "Last 30 days", "90": "Last 90 days", "365": "Last 12 months" } as const;
export type Range = keyof typeof RANGES;

const DAY = 86_400_000;
const n = (v: unknown) => Number(v ?? 0); // SUM and COUNT come back as Decimal or BigInt.
/** Refunded orders don't count as sales. */
const sold = Prisma.sql`o.paidAt IS NOT NULL AND o.status <> 'REFUNDED'`;

export async function getDashboard(range: Range) {
  const days = Number(range);
  const today = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z").getTime();
  const from = new Date(today - (days - 1) * DAY);
  const previous = new Date(from.getTime() - days * DAY);
  const bucket = days > 90 ? Prisma.sql`DATE_FORMAT(o.paidAt, '%Y-%m')` : Prisma.sql`DATE_FORMAT(o.paidAt, '%Y-%m-%d')`;
  type Totals = { revenue: unknown; orders: unknown; buyers: unknown }[];
  const totals = (a: Date, b: Date) => db.$queryRaw<Totals>`SELECT SUM(o.totalCents) revenue, COUNT(*) orders, COUNT(DISTINCT o.email) buyers FROM \`Order\` o WHERE ${sold} AND o.paidAt >= ${a} AND o.paidAt < ${b}`;
  const end = new Date(today + DAY);

  const [now, before, series, top, byCategory, status, lowStock, recent] = await Promise.all([
    totals(from, end), totals(previous, from),
    db.$queryRaw<{ day: string; revenue: unknown; orders: unknown }[]>`SELECT ${bucket} day, SUM(o.totalCents) revenue, COUNT(*) orders FROM \`Order\` o WHERE ${sold} AND o.paidAt >= ${from} GROUP BY day ORDER BY day`,
    db.$queryRaw<{ productId: string | null; name: string; units: unknown; revenue: unknown }[]>`SELECT i.productId, i.name, SUM(i.quantity) units, SUM(i.quantity * i.unitPriceCents) revenue FROM OrderItem i JOIN \`Order\` o ON o.id = i.orderId WHERE ${sold} AND o.paidAt >= ${from} GROUP BY i.productId, i.name ORDER BY revenue DESC LIMIT 6`,
    db.$queryRaw<{ name: string | null; revenue: unknown }[]>`SELECT c.name, SUM(i.quantity * i.unitPriceCents) revenue FROM OrderItem i JOIN \`Order\` o ON o.id = i.orderId LEFT JOIN Product p ON p.id = i.productId LEFT JOIN Category c ON c.id = p.categoryId WHERE ${sold} AND o.paidAt >= ${from} GROUP BY c.name ORDER BY revenue DESC`,
    db.order.groupBy({ by: ["status"], where: { status: { in: ["PAID", "PROCESSING", "SHIPPED"] } }, _count: { _all: true } }),
    db.productVariant.findMany({ where: { isActive: true, product: { status: "ACTIVE" }, stock: { lte: db.productVariant.fields.lowStockAt } }, orderBy: { stock: "asc" }, take: 6, include: { product: { select: { name: true } } } }),
    db.order.findMany({ where: { paidAt: { not: null } }, orderBy: { paidAt: "desc" }, take: 6, select: { id: true, number: true, shipName: true, totalCents: true, status: true, createdAt: true } }),
  ]);

  const found = new Map(series.map((s) => [s.day, s]));
  const keys: string[] = [];
  if (days > 90) for (let d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), 1)); d < end; d.setUTCMonth(d.getUTCMonth() + 1)) keys.push(d.toISOString().slice(0, 7));
  else for (let t = from.getTime(); t < end.getTime(); t += DAY) keys.push(new Date(t).toISOString().slice(0, 10));

  const pack = (t: Totals) => { const revenue = n(t[0]?.revenue), orders = n(t[0]?.orders); return { revenue, orders, buyers: n(t[0]?.buyers), average: orders ? Math.round(revenue / orders) : 0 }; };
  return {
    now: pack(now), before: pack(before),
    series: keys.map((day) => ({ day, revenue: n(found.get(day)?.revenue), orders: n(found.get(day)?.orders) })), // Quiet days show as zero, not gaps.
    top: top.map((t) => ({ ...t, units: n(t.units), revenue: n(t.revenue) })),
    byCategory: byCategory.map((c) => ({ name: c.name ?? "Deleted products", revenue: n(c.revenue) })),
    waiting: Object.fromEntries(status.map((s) => [s.status, s._count._all])) as Partial<Record<"PAID" | "PROCESSING" | "SHIPPED", number>>,
    lowStock, recent,
  };
}
