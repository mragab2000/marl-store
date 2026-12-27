"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { cx } from "@/components/ui";
import { formatMoney } from "@/lib/format";
import type { ProductCardData } from "@/server/catalog";
import { WishlistButton } from "./wishlist-button";

export function ProductCard({ product: p, saved, priority }: { product: ProductCardData; saved: boolean; priority?: boolean }) {
  const [color, setColor] = useState<string | null>(null);
  const picked = p.colors.find((c) => c.name === color);
  const src = picked?.image ?? p.image;
  const param = color ?? p.colorParam;
  const href = `/product/${p.slug}${param ? `?color=${encodeURIComponent(param)}` : ""}`;
  return (
    <article className="group relative">
      <Link href={href} className="relative block aspect-4/5 overflow-hidden bg-mist" tabIndex={-1} aria-hidden>
        {src && <Image src={src} alt="" fill sizes="(min-width: 1024px) 24vw, 48vw" priority={priority} className="object-cover" />}
        {!picked && p.hoverImage && <Image src={p.hoverImage} alt="" fill sizes="(min-width: 1024px) 24vw, 48vw" className="hidden object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100 md:block" />}
        <span className="absolute top-3 left-3 flex flex-col items-start gap-1.5 text-xs font-bold">
          {p.soldOut ? <span className="bg-white px-2 py-1">Sold out</span> : p.compareAtCents ? <span className="bg-wine px-2 py-1 text-white">Save {Math.round((1 - p.priceCents / p.compareAtCents) * 100)}%</span> : p.isNew ? <span className="bg-white px-2 py-1">New</span> : null}
        </span>
      </Link>
      <WishlistButton productId={p.id} name={p.name} saved={saved} className="absolute top-2 right-2 bg-white/90" />
      <div className="pt-3">
        <h3 className="font-sans text-[15px] font-semibold tracking-normal"><Link href={href} className="hover:underline">{p.name}</Link></h3>
        <p className="mt-0.5 text-[15px]">
          {p.hasRange && "From "}<span className={cx(!!p.compareAtCents && "font-semibold text-wine")}>{formatMoney(p.priceCents)}</span>
          {p.compareAtCents && <> <s className="text-soft">{formatMoney(p.compareAtCents)}</s></>}
        </p>
        {p.colors.length > 1 && (
          <div className="mt-2 -ml-1 flex" role="group" aria-label={`${p.name} colours`}>
            {p.colors.slice(0, 6).map((c) => (
              <button key={c.name} type="button" aria-label={c.name} title={c.name} aria-pressed={param ? param === c.name : false} onClick={() => setColor(c.name)} className="group/s grid size-7 place-items-center rounded-full">
                <span className="size-4 rounded-full border border-ink/20 group-aria-pressed/s:ring-2 group-aria-pressed/s:ring-ink group-aria-pressed/s:ring-offset-2" style={{ background: c.hex }} />
              </button>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

export function ProductGrid({ products, savedIds, priority = 0 }: { products: ProductCardData[]; savedIds: string[]; priority?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 lg:grid-cols-4">
      {products.map((p, i) => <ProductCard key={`${p.id}-${p.colorParam}`} product={p} saved={savedIds.includes(p.id)} priority={i < priority} />)}
    </div>
  );
}
