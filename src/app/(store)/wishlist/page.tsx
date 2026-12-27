import type { Metadata } from "next";
import { ProductGrid } from "@/components/store/product-card";
import { ButtonLink, EmptyState } from "@/components/ui";
import { getUser } from "@/server/auth";
import { getWishlist } from "@/server/catalog";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default async function WishlistPage() {
  const user = await getUser();
  const products = user ? await getWishlist(user.id) : [];
  return (
    <div className="wrap pt-10 lg:pt-14">
      <h1 className="mb-8 text-4xl lg:text-6xl">Wishlist</h1>
      {!user ? <EmptyState title="Sign in to see your wishlist" action={<div className="flex flex-wrap gap-3"><ButtonLink href="/login?next=/wishlist">Sign in</ButtonLink><ButtonLink href="/register?next=/wishlist" variant="secondary">Create an account</ButtonLink></div>}>It’s saved to your account, so you can open it on any device.</EmptyState>
        : products.length === 0 ? <EmptyState title="Nothing saved yet" action={<ButtonLink href="/shop">Browse everything</ButtonLink>}>Tap the heart on anything you want to come back to.</EmptyState>
        : <ProductGrid products={products} savedIds={products.map((p) => p.id)} />}
    </div>
  );
}
