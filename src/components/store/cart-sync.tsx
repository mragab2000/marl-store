"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { getQuote, mergeCart } from "@/server/actions/shop";
import { toItems, useCart } from "@/store/cart";

/** Loads the saved bag, merges it at sign-in, clears it at sign-out, and saves later changes to the account. */
export function CartSync({ userId }: { userId: string | null }) {
  const lines = useCart((s) => s.lines);
  const ready = useRef(false);
  const pathname = usePathname();

  useEffect(() => {
    let live = true;
    ready.current = false;
    (async () => {
      await useCart.persist.rehydrate();
      let owner: string | null = null;
      try { owner = localStorage.getItem("marl-bag-owner"); } catch { /* storage can be blocked */ }
      // The bag belonged to someone who has signed out: don't leave it on a shared computer.
      if (owner && owner !== userId) useCart.getState().clear();
      if (userId) {
        const sent = new Map(useCart.getState().lines.map((l) => [l.variantId, l.quantity]));
        const result = await mergeCart(toItems(useCart.getState().lines)).catch(() => null);
        if (!live) return;
        ready.current = true;
        if (result?.ok) {
          // Anything added, changed or removed while we waited wins over the server's answer.
          const now = useCart.getState().lines;
          const changed = now.filter((l) => sent.get(l.variantId) !== l.quantity);
          const skip = new Set([...changed.map((l) => l.variantId), ...[...sent.keys()].filter((id) => !now.some((l) => l.variantId === id))]);
          useCart.getState().replace([...result.data.lines.filter((l) => !skip.has(l.variantId)), ...changed]);
        }
      }
      try { if (userId) localStorage.setItem("marl-bag-owner", userId); else localStorage.removeItem("marl-bag-owner"); } catch { /* ditto */ }
      if (live) ready.current = true;
    })();
    return () => { live = false; };
  }, [userId]);

  useEffect(() => {
    if (!userId || !ready.current) return;
    const timer = setTimeout(() => void getQuote({ items: toItems(lines) }), 800);
    return () => clearTimeout(timer);
  }, [lines, userId]);

  // Keep several open tabs in step.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === "marl-bag") void useCart.persist.rehydrate(); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => useCart.getState().setOpen(false), [pathname]);
  return null;
}
