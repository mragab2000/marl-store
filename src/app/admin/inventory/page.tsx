import Link from "next/link";
import { EmptyRow, FilterBar, FilterSelect, PageHead, Pager, pageOf, Panel, param, Table, Td, Th, type Params } from "@/components/admin/kit";
import { StockDialog } from "@/components/admin/stock-dialog";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { formatDateTime, formatNumber, variantLabel } from "@/lib/format";
import { requireAdmin } from "@/server/auth";

export const metadata = { title: "Inventory" };
const PER_PAGE = 25;
const REASON = { INITIAL: "First stock", ADJUSTMENT: "Adjusted", SALE: "Reserved by order", RELEASE: "Returned from order" } as const;

export default async function InventoryPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdmin();
  const p = await searchParams;
  const q = param(p, "q"), show = param(p, "show"), page = pageOf(p);
  const where: Prisma.ProductVariantWhereInput = {
    ...(q && { OR: [{ sku: { contains: q } }, { product: { name: { contains: q } } }, { color: { contains: q } }] }),
    ...(show === "low" && { stock: { lte: db.productVariant.fields.lowStockAt } }), ...(show === "out" && { stock: 0 }),
  };
  const [total, rows, movements] = await Promise.all([
    db.productVariant.count({ where }),
    db.productVariant.findMany({ where, orderBy: show ? [{ stock: "asc" }] : [{ product: { name: "asc" } }, { position: "asc" }], skip: (page - 1) * PER_PAGE, take: PER_PAGE, include: { product: { select: { id: true, name: true } } } }),
    db.stockMovement.findMany({ where: { variant: where }, orderBy: { createdAt: "desc" }, take: 12, include: { variant: { include: { product: { select: { name: true } } } }, user: { select: { name: true } }, order: { select: { id: true, number: true } } } }),
  ]);
  return (
    <>
      <PageHead title="Inventory" />
      <FilterBar q={q} placeholder="Product, colour or SKU"><FilterSelect name="show" label="Stock level" value={show} options={[["", "All stock"], ["low", "Low or sold out"], ["out", "Sold out"]]} /></FilterBar>
      <Table label="Stock by variant" head={<><Th>Product</Th><Th>Option</Th><Th>SKU</Th><Th className="text-right">In stock</Th><Th className="text-right">Warn at</Th><Th /></>}>
        {rows.length === 0 && <EmptyRow span={6}>Nothing matches.</EmptyRow>}
        {rows.map((v) => (
          <tr key={v.id}>
            <Td><Link href={`/admin/products/${v.product.id}`} className="font-semibold hover:underline">{v.product.name}</Link></Td>
            <Td><span className="flex items-center gap-2 whitespace-nowrap">{v.colorHex && <span className="size-4 rounded-full border border-ink/20" style={{ background: v.colorHex }} />}{variantLabel(v) || "Standard"}</span></Td><Td className="text-soft">{v.sku}</Td>
            <Td className={`text-right font-semibold tabular-nums ${v.stock === 0 ? "text-bad" : v.stock <= v.lowStockAt ? "text-warn" : ""}`}>{formatNumber(v.stock)}</Td><Td className="text-right text-soft tabular-nums">{v.lowStockAt}</Td>
            <Td className="text-right"><StockDialog id={v.id} title={[v.product.name, variantLabel(v)].filter(Boolean).join(", ")} stock={v.stock} /></Td>
          </tr>
        ))}
      </Table>
      <Pager path="/admin/inventory" params={{ q, show }} page={page} total={total} perPage={PER_PAGE} />
      <Panel title="Recent changes" className="mt-8">
        {movements.length === 0 ? <p className="text-soft">No changes yet.</p> : (
          <ul className="divide-y divide-line text-[15px]">
            {movements.map((m) => (
              <li key={m.id} className="grid grid-cols-[3.5rem_1fr] gap-x-3 py-2.5 sm:grid-cols-[3.5rem_1fr_1fr_auto]">
                <strong className={`tabular-nums ${m.delta > 0 ? "text-good" : ""}`}>{m.delta > 0 ? `+${m.delta}` : `−${-m.delta}`}</strong><span>{m.variant.product.name} <span className="text-soft">{variantLabel(m.variant)}</span></span>
                <span className="col-start-2 text-soft sm:col-start-auto">{REASON[m.reason]}{m.order && <> <Link href={`/admin/orders/${m.order.id}`} className="underline underline-offset-4">{m.order.number}</Link></>}{m.note && `: ${m.note}`}{m.user && ` by ${m.user.name}`}</span><span className="col-start-2 text-sm text-soft sm:col-start-auto">{formatDateTime(m.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
