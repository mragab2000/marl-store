"use client";
import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/ui/confirm";
import { deleteProduct } from "@/server/actions/admin";

export function DeleteProduct({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  return <ConfirmButton label="Delete" title={`Delete ${name}?`} body="It disappears from the store, wishlists and bags. Past orders keep their details. To hide it for now instead, set its status to Archived." confirm="Delete product" action={async () => {
    const result = await deleteProduct(id);
    if (result.ok) router.replace("/admin/products");
    return result;
  }} />;
}
