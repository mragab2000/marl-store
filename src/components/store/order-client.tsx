"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useCart } from "@/store/cart";

/** Takes paid items out of the bag, once per order, so revisiting this page doesn't empty a new bag. */
export function ClearBag({ orderNumber, variantIds }: { orderNumber: string; variantIds: string[] }) {
  const ids = variantIds.join();
  useEffect(() => {
    const clear = () => {
      const key = `marl-cleared-${orderNumber}`;
      try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch { /* storage can be blocked */ }
      const { lines, replace, setPromo } = useCart.getState();
      const bought = new Set(ids.split(","));
      replace(lines.filter((l) => !bought.has(l.variantId)));
      setPromo("");
    };
    if (useCart.persist.hasHydrated()) clear();
    return useCart.persist.onFinishHydration(clear);
  }, [orderNumber, ids]);
  return null;
}

export function RefreshWhilePending() {
  const router = useRouter();
  useEffect(() => {
    let tries = 0;
    const timer = setInterval(() => (++tries > 20 ? clearInterval(timer) : router.refresh()), 3000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
