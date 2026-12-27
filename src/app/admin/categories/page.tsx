import Image from "next/image";
import Link from "next/link";
import { CategoryDialog, DeleteCategory } from "@/components/admin/category-dialog";
import { EmptyRow, PageHead, Table, Td, Th } from "@/components/admin/kit";
import { Badge } from "@/components/ui";
import { db } from "@/lib/db";
import { requireAdmin } from "@/server/auth";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  await requireAdmin();
  const rows = await db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { products: true } } } });
  return (
    <>
      <PageHead title="Categories"><CategoryDialog /></PageHead>
      <Table label="Categories" head={<><Th>Category</Th><Th>Web address</Th><Th className="text-right">Products</Th><Th>Store</Th><Th /></>}>
        {rows.length === 0 && <EmptyRow span={5}>No categories yet. Add one before adding products.</EmptyRow>}
        {rows.map((c) => (
          <tr key={c.id}>
            <Td><span className="flex items-center gap-3 font-semibold"><span className="relative h-11 w-14 shrink-0 bg-mist">{c.imageUrl && <Image src={c.imageUrl} alt="" fill sizes="56px" className="object-cover" />}</span>{c.name}</span></Td>
            <Td className="text-soft">/category/{c.slug}</Td><Td className="text-right tabular-nums"><Link href={`/admin/products?category=${c.id}`} className="underline underline-offset-4">{c._count.products}</Link></Td>
            <Td><Badge className={c.isActive ? "bg-[#e8f3e9] text-good" : "bg-mist text-soft"}>{c.isActive ? "Shown" : "Hidden"}</Badge></Td>
            <Td className="text-right whitespace-nowrap"><CategoryDialog category={{ id: c.id, name: c.name, slug: c.slug, description: c.description, imageUrl: c.imageUrl, sortOrder: c.sortOrder, isActive: c.isActive }} /> <DeleteCategory id={c.id} name={c.name} /></Td>
          </tr>
        ))}
      </Table>
    </>
  );
}
