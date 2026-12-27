import Image from "next/image";
import Link from "next/link";
import { EmptyRow, FilterBar, FilterSelect, PageHead, Pager, pageOf, param, Table, Td, Th, type Params } from "@/components/admin/kit";
import { Badge, ButtonLink } from "@/components/ui";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { formatExact, formatNumber } from "@/lib/format";
import { requireAdmin } from "@/server/auth";

export const metadata = { title: "Products" };
const PER_PAGE = 20;
const STATUS = { ACTIVE: ["Live", "bg-[#e8f3e9] text-good"], DRAFT: ["Draft", "bg-[#fdf3dc] text-warn"], ARCHIVED: ["Archived", "bg-mist text-soft"] } as const;

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdmin();
  const p = await searchParams;
  const q = param(p, "q"), status = param(p, "status"), category = param(p, "category"), page = pageOf(p);
  const where: Prisma.ProductWhereInput = {
    ...(q && { OR: [{ name: { contains: q } }, { variants: { some: { sku: { contains: q } } } }] }), ...(status in STATUS && { status: status as keyof typeof STATUS }), ...(category && { categoryId: category }),
  };
  const [total, rows, categories] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE, include: { category: { select: { name: true } }, images: { orderBy: { position: "asc" }, take: 1 }, variants: { select: { stock: true } } } }),
    db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
  ]);
  return (
    <>
      <PageHead title="Products"><ButtonLink href="/admin/products/new">Add a product</ButtonLink></PageHead>
      <FilterBar q={q} placeholder="Name or SKU">
        <FilterSelect name="status" label="Status" value={status} options={[["", "Any status"], ...Object.entries(STATUS).map(([k, [name]]) => [k, name] as [string, string])]} />
        <FilterSelect name="category" label="Category" value={category} options={[["", "Any category"], ...categories.map((c) => [c.id, c.name] as [string, string])]} />
      </FilterBar>
      <Table label="Products" head={<><Th>Product</Th><Th>Status</Th><Th>Category</Th><Th className="text-right">Price</Th><Th className="text-right">In stock</Th><Th className="text-right">Sold</Th></>}>
        {rows.length === 0 && <EmptyRow span={6}>No products match.</EmptyRow>}
        {rows.map((r) => {
          const stock = r.variants.reduce((n, v) => n + v.stock, 0);
          return (
            <tr key={r.id}>
              <Td><Link href={`/admin/products/${r.id}`} className="flex min-w-56 items-center gap-3 font-semibold hover:underline"><span className="relative h-12 w-10 shrink-0 bg-mist">{r.images[0] && <Image src={r.images[0].url} alt="" fill sizes="40px" className="object-cover" />}</span>{r.name}</Link></Td>
              <Td><Badge className={STATUS[r.status][1]}>{STATUS[r.status][0]}</Badge></Td><Td>{r.category.name}</Td><Td className="text-right tabular-nums">{formatExact(r.priceCents)}</Td>
              <Td className={`text-right tabular-nums ${stock === 0 ? "font-semibold text-bad" : ""}`}>{formatNumber(stock)}</Td><Td className="text-right tabular-nums">{formatNumber(r.unitsSold)}</Td>
            </tr>
          );
        })}
      </Table>
      <Pager path="/admin/products" params={{ q, status, category }} page={page} total={total} perPage={PER_PAGE} />
    </>
  );
}
