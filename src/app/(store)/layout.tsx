import type { ReactNode } from "react";
import { CartDrawer } from "@/components/store/cart-drawer";
import { CartSync } from "@/components/store/cart-sync";
import { Footer } from "@/components/store/footer";
import { Header } from "@/components/store/header";
import { getUser } from "@/server/auth";
import { getBannerPromo, getCategories } from "@/server/catalog";

export default async function StoreLayout({ children }: { children: ReactNode }) {
  const [user, categories, promo] = await Promise.all([getUser(), getCategories(), getBannerPromo()]);
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:px-4 focus:py-2">Skip to content</a>
      <p className="bg-wine px-4 py-2 text-center text-sm font-medium text-white">
        {promo ? <>{promo.description || "Save on your order"} with code <strong className="text-butter">{promo.code}</strong></> : "Free standard shipping on orders over $90"}
      </p>
      <Header categories={categories.map(({ slug, name }) => ({ slug, name }))} user={user && { name: user.name, isAdmin: user.role === "ADMIN" }} />
      <main id="main" className="flex-1">{children}</main>
      <Footer categories={categories} signedIn={!!user} />
      <CartDrawer />
      <CartSync userId={user?.id ?? null} />
    </div>
  );
}
