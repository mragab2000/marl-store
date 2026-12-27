"use client";
import { Minus, Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { formatExact } from "@/lib/format";
import type { CartLine } from "@/server/cart";
import { useCart } from "@/store/cart";

export function QuantityStepper({ value, max, onChange, label }: { value: number; max: number; onChange: (n: number) => void; label: string }) {
  const button = "grid size-10 place-items-center rounded-full hover:bg-mist disabled:opacity-35";
  return (
    <div role="group" aria-label={`Quantity of ${label}`} className="inline-flex items-center rounded-full border border-[#a98f96]">
      <button type="button" className={button} aria-label="One fewer" disabled={value <= 1} onClick={() => onChange(value - 1)}><Minus size={16} /></button>
      <span aria-live="polite" className="w-7 text-center font-semibold tabular-nums">{value}</span>
      <button type="button" className={button} aria-label="One more" disabled={value >= max} onClick={() => onChange(value + 1)}><Plus size={16} /></button>
    </div>
  );
}

export function CartLines({ lines }: { lines: CartLine[] }) {
  const setQuantity = useCart((s) => s.setQuantity);
  const remove = useCart((s) => s.remove);
  return (
    <ul className="divide-y divide-line">
      {lines.map((l) => (
        <li key={l.variantId} className="flex gap-4 py-5">
          <Link href={`/product/${l.slug}${l.color ? `?color=${encodeURIComponent(l.color)}` : ""}`} className="relative h-28 w-[5.6rem] shrink-0 bg-mist">
            {l.imageUrl && <Image src={l.imageUrl} alt="" fill sizes="90px" className="object-cover" />}
          </Link>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex justify-between gap-3">
              <Link href={`/product/${l.slug}`} className="font-semibold hover:underline">{l.name}</Link>
              <p className="font-semibold tabular-nums">{formatExact(l.unitPriceCents * l.quantity)}</p>
            </div>
            <p className="text-sm text-soft">{l.label}</p>
            <div className="mt-auto flex items-center justify-between pt-2">
              <QuantityStepper value={l.quantity} max={l.available} label={l.name} onChange={(n) => setQuantity(l.variantId, n)} />
              <button type="button" className="text-sm underline underline-offset-4 hover:text-wine" aria-label={`Remove ${l.name} ${l.label}`} onClick={() => remove(l.variantId)}>Remove</button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
