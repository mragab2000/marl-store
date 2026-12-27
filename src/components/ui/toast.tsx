"use client";
import { Check, CircleAlert } from "lucide-react";
import { create } from "zustand";

type Toast = { id: number; text: string; tone: "good" | "bad" };
const useToasts = create<{ toasts: Toast[] }>(() => ({ toasts: [] }));
let next = 1;

export function toast(text: string, tone: Toast["tone"] = "good") {
  const id = next++;
  useToasts.setState((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, tone }] }));
  setTimeout(() => useToasts.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 4500);
}

export function Toaster() {
  const toasts = useToasts((s) => s.toasts);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-center gap-2">
      {toasts.map((t) => (
        <div key={t.id} className="flex max-w-md animate-pop items-center gap-2.5 rounded-full bg-ink px-5 py-3 text-sm font-medium text-white">
          {t.tone === "good" ? <Check size={18} className="text-butter" aria-hidden /> : <CircleAlert size={18} className="text-blush" aria-hidden />}
          {t.text}
        </div>
      ))}
    </div>
  );
}
