"use client";
import { Button, ButtonLink } from "@/components/ui";
import { Drawer } from "@/components/ui/drawer";
import { formatExact } from "@/lib/format";
import { FREE_SHIPPING_FROM_CENTS } from "@/lib/shipping";
import { useCart } from "@/store/cart";
import { CartLines } from "./cart-lines";

export function CartDrawer() {
  const { lines, open, setOpen } = useCart();
  const subtotal = lines.reduce((n, l) => n + l.unitPriceCents * l.quantity, 0);
  return (
    <Drawer open={open} onClose={() => setOpen(false)} title="Your bag">
      {lines.length === 0 ? (
        <div className="p-5"><p className="text-lg">Your bag is empty.</p><p className="mt-1 mb-6 text-soft">Things you add will wait for you here.</p><ButtonLink href="/shop" onClick={() => setOpen(false)}>Browse everything</ButtonLink></div>
      ) : (
        <>
          <FreeShippingMeter subtotal={subtotal} className="border-b border-line px-5 py-4" />
          <div className="flex-1 overflow-y-auto px-5"><CartLines lines={lines} /></div>
          <div className="border-t border-line p-5">
            <div className="flex justify-between text-lg font-semibold"><span>Subtotal</span><span className="tabular-nums">{formatExact(subtotal)}</span></div>
            <p className="mt-1 mb-4 text-sm text-soft">Shipping and promo codes are added at checkout.</p>
            <ButtonLink href="/checkout" size="lg" className="w-full" onClick={() => setOpen(false)}>Check out</ButtonLink>
            <div className="mt-2 flex gap-2"><ButtonLink href="/cart" variant="quiet" className="flex-1" onClick={() => setOpen(false)}>View bag</ButtonLink><Button variant="quiet" className="flex-1" onClick={() => setOpen(false)}>Keep shopping</Button></div>
          </div>
        </>
      )}
    </Drawer>
  );
}

export function FreeShippingMeter({ subtotal, className }: { subtotal: number; className?: string }) {
  const left = FREE_SHIPPING_FROM_CENTS - subtotal;
  return (
    <div className={className}>
      <p className="text-sm font-medium">{left > 0 ? `${formatExact(left)} away from free standard shipping` : "Your order ships free with standard delivery"}</p>
      <div aria-hidden className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-wine transition-[width] duration-500" style={{ width: `${Math.min(100, (subtotal / FREE_SHIPPING_FROM_CENTS) * 100)}%` }} /></div>
    </div>
  );
}
