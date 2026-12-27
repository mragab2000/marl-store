"use client";
import Image from "next/image";
import { useState, type ReactNode } from "react";
import { Button, cx } from "@/components/ui";
import { formatMoney, variantLabel } from "@/lib/format";
import { MAX_PER_LINE } from "@/lib/validation";
import { useCart } from "@/store/cart";
import { QuantityStepper } from "./cart-lines";
import { WishlistButton } from "./wishlist-button";

type Variant = { id: string; sku: string; size: string; color: string; colorHex: string; priceCents: number; stock: number; low: boolean };
type Product = { id: string; slug: string; name: string; summary: string; basePriceCents: number; compareAtCents: number | null; images: { id: string; url: string; alt: string; color: string }[]; variants: Variant[] };

export function ProductView({ product: p, initialColor, saved, children }: { product: Product; initialColor: string; saved: boolean; children: ReactNode }) {
  const start = p.variants.find((v) => v.color === initialColor && v.stock > 0) ?? p.variants.find((v) => v.color === initialColor) ?? p.variants.find((v) => v.stock > 0) ?? p.variants[0]!;
  const [variantId, setVariantId] = useState(start.id);
  const [quantity, setQuantity] = useState(1);
  const add = useCart((s) => s.add);
  const variant = p.variants.find((v) => v.id === variantId) ?? start;
  const colors = [...new Map(p.variants.filter((v) => v.color).map((v) => [v.color, v.colorHex]))];
  const sizes = [...new Set(p.variants.map((v) => v.size).filter(Boolean))];
  const max = Math.min(variant.stock, MAX_PER_LINE);
  const matching = p.images.filter((i) => i.color === variant.color || !i.color);
  const images = matching.length ? matching : p.images;

  const choose = (color: string, size: string) => {
    // Keep the size when it exists in the new colour, otherwise take the nearest thing in stock.
    const next = p.variants.find((v) => v.color === color && v.size === size) ?? p.variants.find((v) => v.color === color && v.stock > 0) ?? p.variants.find((v) => v.color === color);
    if (!next) return;
    setVariantId(next.id);
    setQuantity((q) => Math.max(1, Math.min(q, next.stock)));
    const url = new URL(window.location.href);
    if (next.color) url.searchParams.set("color", next.color);
    window.history.replaceState(null, "", url);
  };

  const addToBag = () => add({ variantId: variant.id, productId: p.id, slug: p.slug, name: p.name, label: variantLabel(variant), color: variant.color, sku: variant.sku, imageUrl: images[0]?.url ?? null, unitPriceCents: variant.priceCents, quantity, available: max });

  return (
    <div className="grid gap-8 md:grid-cols-[1.25fr_1fr] lg:gap-16">
      <div aria-label="Product photos" role="group" className="-mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto [scrollbar-width:none] sm:mx-0 md:grid md:snap-none md:gap-4 md:overflow-visible lg:grid-cols-2">
        {images.map((img, i) => (
          <div key={img.id} className={cx("relative aspect-4/5 w-[88%] shrink-0 snap-center animate-fade bg-mist md:w-auto", images.length % 2 === 1 && i === 0 && "lg:col-span-2")}>
            <Image src={img.url} alt={img.alt || p.name} fill priority={i === 0} sizes="(min-width: 1024px) 32vw, (min-width: 768px) 55vw, 88vw" className="object-cover" />
          </div>
        ))}
        {images.length === 0 && <div className="aspect-4/5 w-full bg-mist" />}
      </div>
      <div className="md:sticky md:top-24 md:self-start">
        <h1 className="text-4xl lg:text-5xl">{p.name}</h1>
        <p className="mt-3 text-lg text-soft">{p.summary}</p>
        <p className="mt-5 text-2xl font-semibold" data-testid="price">
          {formatMoney(variant.priceCents)}
          {p.compareAtCents && p.compareAtCents > variant.priceCents && <s className="ml-2.5 text-lg font-normal text-soft">{formatMoney(p.compareAtCents)}</s>}
        </p>
        {colors.length > 0 && (
          <fieldset className="mt-7">
            <legend className="mb-3"><span className="font-semibold">Colour:</span> {variant.color}</legend>
            <div className="flex flex-wrap gap-3">
              {colors.map(([name, hex]) => (
                <label key={name} title={name} className="cursor-pointer">
                  <input type="radio" name="color" value={name} aria-label={name} className="peer sr-only" checked={variant.color === name} onChange={() => choose(name, variant.size)} />
                  <span className="block size-11 rounded-full border border-ink/20 ring-offset-3 peer-checked:ring-2 peer-checked:ring-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-6 peer-focus-visible:outline-wine" style={{ background: hex }} />
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {sizes.length > 0 && (
          <fieldset className="mt-7">
            <legend className="mb-3"><span className="font-semibold">Size:</span> {variant.size}</legend>
            <div className="flex flex-wrap gap-2">
              {sizes.map((size) => {
                const option = p.variants.find((v) => v.color === variant.color && v.size === size);
                return (
                  <label key={size} className={cx("cursor-pointer rounded-full border border-[#a98f96] px-5 py-2.5 font-medium has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-wine", !option?.stock && "text-soft line-through", !option && "opacity-40")}>
                    <input type="radio" name="size" value={size} className="sr-only" disabled={!option} checked={variant.size === size} onChange={() => choose(variant.color, size)} />{size}
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}
        <p aria-live="polite" className={cx("mt-6 text-[15px] font-medium", variant.stock <= 0 ? "text-bad" : variant.low ? "text-warn" : "text-good")}>
          {variant.stock <= 0 ? "Sold out in this option" : variant.low ? `Only ${variant.stock} left` : "In stock, ready to ship"}
        </p>
        <div className="mt-4 flex gap-3">
          {variant.stock > 0 && <QuantityStepper value={quantity} max={max} onChange={setQuantity} label={p.name} />}
          <Button size="lg" className="flex-1" disabled={variant.stock <= 0} onClick={addToBag}>{variant.stock <= 0 ? "Sold out" : "Add to bag"}</Button>
        </div>
        <WishlistButton productId={p.id} name={p.name} saved={saved} label className="mt-3 -ml-1 px-3 font-semibold hover:bg-mist" />
        <div className="mt-7">{children}</div>
      </div>
    </div>
  );
}
