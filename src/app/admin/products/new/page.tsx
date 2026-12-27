import { PageHead } from "@/components/admin/kit";
import { ProductForm } from "@/components/admin/product-form";
import { db } from "@/lib/db";
import { requireAdmin } from "@/server/auth";

export const metadata = { title: "Add a product" };

export default async function NewProductPage() {
  await requireAdmin();
  const categories = await db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } });
  return <><PageHead title="Add a product" back={{ href: "/admin/products", label: "All products" }} /><ProductForm id={null} categories={categories} initial={null} /></>;
}
