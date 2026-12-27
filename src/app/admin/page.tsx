import Link from "next/link";
import { PageHead, Panel } from "@/components/admin/kit";
import { SalesChart } from "@/components/admin/sales-chart";
import { cx, StatusBadge } from "@/components/ui";
import { formatDate, formatExact, formatMoney, formatNumber, variantLabel } from "@/lib/format";
import { getDashboard, RANGES, type Range } from "@/server/analytics";
import { requireAdmin } from "@/server/auth";

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  await requireAdmin();
  const asked = (await searchParams).range;
  const range: Range = asked && asked in RANGES ? (asked as Range) : "30";
  const d = await getDashboard(range);
  const stats = [
    ["Sales", d.now.revenue, d.before.revenue, formatMoney], ["Orders", d.now.orders, d.before.orders, formatNumber],
    ["Average order", d.now.average, d.before.average, formatExact], ["Customers", d.now.buyers, d.before.buyers, formatNumber],
  ] as const;
  const topRevenue = Math.max(1, ...d.byCategory.map((c) => c.revenue));
  return (
    <>
      <PageHead title="Overview">
        <nav aria-label="Period" className="flex flex-wrap gap-1 rounded-full bg-mist p-1 text-sm font-semibold">{Object.entries(RANGES).map(([k, name]) => <Link key={k} href={`/admin?range=${k}`} aria-current={k === range ? "true" : undefined} className="rounded-full px-3.5 py-1.5 aria-[current=true]:bg-wine aria-[current=true]:text-white">{name}</Link>)}</nav>
      </PageHead>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-4">
        {stats.map(([name, now, before, format]) => {
          const change = before ? Math.round(((now - before) / before) * 100) : null;
          return <div key={name} className="bg-white p-5"><dt className="text-sm font-medium text-soft">{name}</dt><dd className="mt-1 font-display text-3xl font-semibold tracking-tight">{format(now)}</dd><dd className={cx("mt-1 text-sm", !change ? "text-soft" : change >= 0 ? "text-good" : "text-bad")}>{change === null ? "No earlier sales to compare" : change === 0 ? "Same as the period before" : `${change >= 0 ? "Up" : "Down"} ${Math.abs(change)}% on the period before`}</dd></div>;
        })}
      </dl>
      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Panel title={`Sales per ${range === "365" ? "month" : "day"}`} className="lg:col-span-2"><SalesChart data={d.series} /></Panel>
        <Panel title="Needs attention">
          <ul className="grid gap-3 text-[15px]">
            {([["Paid, not started", d.waiting.PAID, "PAID"], ["Being prepared", d.waiting.PROCESSING, "PROCESSING"], ["On the way", d.waiting.SHIPPED, "SHIPPED"]] as const).map(([name, count, status]) => <li key={status}><Link href={`/admin/orders?status=${status}`} className="flex justify-between hover:underline"><span>{name}</span><strong className="tabular-nums">{count ?? 0}</strong></Link></li>)}
          </ul>
          <h3 className="mt-6 mb-3 flex justify-between text-base">Low stock <Link href="/admin/inventory?show=low" className="font-sans text-sm font-normal underline underline-offset-4">See all</Link></h3>
          {d.lowStock.length === 0 ? <p className="text-[15px] text-soft">Everything is well stocked.</p> : <ul className="grid gap-2 text-[15px]">{d.lowStock.map((v) => <li key={v.id} className="flex justify-between gap-3"><span className="truncate">{v.product.name} <span className="text-soft">{variantLabel(v)}</span></span><strong className={v.stock === 0 ? "text-bad" : "text-warn"}>{v.stock === 0 ? "None" : v.stock}</strong></li>)}</ul>}
        </Panel>
        <Panel title="Best sellers" className="lg:col-span-2">
          {d.top.length === 0 ? <p className="text-soft">No sales in this period.</p> : <table className="w-full text-[15px]"><thead className="text-left text-sm text-soft"><tr><th className="pb-2 font-semibold">Product</th><th className="pb-2 text-right font-semibold">Sold</th><th className="pb-2 text-right font-semibold">Sales</th></tr></thead><tbody className="divide-y divide-line">{d.top.map((t) => <tr key={t.productId ?? t.name}><td className="py-2.5">{t.productId ? <Link href={`/admin/products/${t.productId}`} className="hover:underline">{t.name}</Link> : t.name}</td><td className="text-right tabular-nums">{formatNumber(t.units)}</td><td className="text-right tabular-nums">{formatMoney(t.revenue)}</td></tr>)}</tbody></table>}
        </Panel>
        <Panel title="Sales by category">
          {d.byCategory.length === 0 ? <p className="text-soft">No sales in this period.</p> : <ul className="grid gap-3.5 text-[15px]">{d.byCategory.map((c) => <li key={c.name}><span className="mb-1.5 flex justify-between"><span>{c.name}</span><span className="tabular-nums">{formatMoney(c.revenue)}</span></span><span aria-hidden className="block h-2 rounded-r-[4px] bg-wine" style={{ width: `${(c.revenue / topRevenue) * 100}%` }} /></li>)}</ul>}
        </Panel>
        <Panel title="Latest orders" aside={<Link href="/admin/orders" className="text-sm underline underline-offset-4">See all</Link>} className="lg:col-span-3">
          <ul className="divide-y divide-line text-[15px]">{d.recent.map((o) => <li key={o.id}><Link href={`/admin/orders/${o.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-2.5 hover:underline sm:grid-cols-[8rem_1fr_7rem_8rem_6rem]"><strong className="font-semibold">{o.number}</strong><span>{o.shipName}</span><span className="text-soft">{formatDate(o.createdAt)}</span><span><StatusBadge status={o.status} /></span><span className="text-right tabular-nums">{formatExact(o.totalCents)}</span></Link></li>)}</ul>
        </Panel>
      </div>
    </>
  );
}
