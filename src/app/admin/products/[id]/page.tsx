import { notFound } from "next/navigation";
import { DeleteProduct } from "@/components/admin/delete-product";
import { PageHead } from "@/components/admin/kit";
import { ProductForm } from "@/components/admin/product-form";
import { ButtonLink } from "@/components/ui";
import { db } from "@/lib/db";
import { requireAdmin } from "@/server/auth";

export const metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [p, categories] = await Promise.all([
    db.product.findUnique({ where: { id }, include: { images: { orderBy: { position: "asc" } }, variants: { orderBy: { position: "asc" } } } }),
    db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!p) notFound();
  return (
    <>
      <PageHead title={p.name} back={{ href: "/admin/products", label: "All products" }}>{p.status === "ACTIVE" && <ButtonLink href={`/product/${p.slug}`} variant="secondary" size="sm">View in store</ButtonLink>}<DeleteProduct id={p.id} name={p.name} /></PageHead>
      <ProductForm
        id={p.id} key={p.updatedAt.toISOString()} categories={categories}
        initial={{
          name: p.name, slug: p.slug, summary: p.summary, description: p.description, material: p.material, care: p.care, dimensions: p.dimensions, keywords: p.keywords, categoryId: p.categoryId, status: p.status, isFeatured: p.isFeatured, compareAtCents: p.compareAtCents,
          images: p.images.map(({ url, alt, color }) => ({ url, alt, color })),
          variants: p.variants.map(({ id, sku, size, color, colorHex, priceCents, stock, lowStockAt, isActive }) => ({ id, sku, size, color, colorHex, priceCents, stock, lowStockAt, isActive })),
        }}
      />
    </>
  );
}
