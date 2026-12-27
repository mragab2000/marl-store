"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ShippingKey } from "@/lib/shipping";
import { getQuote } from "@/server/actions/shop";
import type { Quote } from "@/server/cart";
import { toItems, useCart } from "@/store/cart";

const OFFLINE = { ok: false as const, error: "We couldn’t update your bag. Check your connection." };

/** Re-prices the bag on the server whenever it changes, and applies any corrections to the bag. */
export function useQuote(method: ShippingKey = "STANDARD") {
  const lines = useCart((s) => s.lines);
  const promoCode = useCart((s) => s.promoCode);
  const ready = useSyncExternalStore(useCart.persist.onFinishHydration, useCart.persist.hasHydrated, () => false);
  const [notices, setNotices] = useState<string[]>([]);
  const [answer, setAnswer] = useState<{ key: string; quote: Quote | null; error: string }>({ key: "", quote: null, error: "" });
  const latest = useRef("");
  const key = JSON.stringify([toItems(lines), promoCode, method]);

  useEffect(() => {
    if (!ready) return;
    const [items, code, m] = JSON.parse(key) as [ReturnType<typeof toItems>, string, ShippingKey];
    latest.current = key;
    const timer = setTimeout(async () => {
      const result = await getQuote({ items, promoCode: code, method: m }).catch(() => OFFLINE);
      if (latest.current !== key) return; // A newer change is already on its way.
      if (!result.ok) return setAnswer((a) => ({ key, quote: a.quote, error: result.error }));
      setAnswer({ key, quote: result.data, error: "" });
      if (result.data.notices.length) setNotices(result.data.notices);
      if (JSON.stringify(result.data.lines) !== JSON.stringify(useCart.getState().lines)) useCart.getState().replace(result.data.lines);
    }, 200);
    return () => clearTimeout(timer);
  }, [key, ready]);

  // Totals on screen belong to an older bag until the answer for this one arrives.
  return { quote: answer.quote, error: answer.error, loading: answer.key !== key, lines, notices, ready };
}
