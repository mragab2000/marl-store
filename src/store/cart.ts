"use client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartLine } from "@/server/cart";
import { MAX_PER_LINE } from "@/lib/validation";

type CartState = {
  lines: CartLine[];
  promoCode: string;
  open: boolean;
  add: (line: CartLine) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  /** Swap in the server's version after it re-checks prices and stock. */
  replace: (lines: CartLine[]) => void;
  setPromo: (code: string) => void;
  setOpen: (open: boolean) => void;
  clear: () => void;
};

/** localStorage that stays quiet on the server and when the browser blocks storage. The bag then lasts for the visit. */
const attempt = <T,>(run: () => T, fallback: T) => { try { return run(); } catch { return fallback; } };
const storage = createJSONStorage<Pick<CartState, "lines" | "promoCode">>(() => ({
  getItem: (key) => attempt(() => localStorage.getItem(key), null),
  setItem: (key, value) => attempt(() => localStorage.setItem(key, value), undefined),
  removeItem: (key) => attempt(() => localStorage.removeItem(key), undefined),
}));

const clamp = (n: number, available: number) => Math.max(1, Math.min(n, available, MAX_PER_LINE));

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [], promoCode: "", open: false,
      add: (line) =>
        set((s) => {
          const existing = s.lines.find((l) => l.variantId === line.variantId);
          return {
            open: true,
            lines: existing
              ? s.lines.map((l) => (l === existing ? { ...line, quantity: clamp(l.quantity + line.quantity, line.available) } : l))
              : [...s.lines, { ...line, quantity: clamp(line.quantity, line.available) }],
          };
        }),
      setQuantity: (variantId, quantity) => set((s) => ({ lines: s.lines.map((l) => (l.variantId === variantId ? { ...l, quantity: clamp(quantity, l.available) } : l)) })),
      remove: (variantId) => set((s) => ({ lines: s.lines.filter((l) => l.variantId !== variantId) })),
      replace: (lines) => set({ lines }),
      setPromo: (promoCode) => set({ promoCode }),
      setOpen: (open) => set({ open }),
      clear: () => set({ lines: [], promoCode: "" }),
    }),
    // Only the bag itself is saved. Rehydrated after mount so server and browser HTML match.
    { name: "marl-bag", version: 1, storage, skipHydration: true, partialize: ({ lines, promoCode }) => ({ lines, promoCode }) },
  ),
);

export const toItems = (lines: CartLine[]) => lines.map(({ variantId, quantity }) => ({ variantId, quantity }));
export const countItems = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity, 0);
