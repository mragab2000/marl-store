"use client";
import { SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { Button, cx } from "@/components/ui";
import { Drawer } from "@/components/ui/drawer";

function useFilterParams() {
  const router = useRouter();
  const pathname = usePathname();
  const current = useSearchParams().toString();
  // Ticks show at once, and quick clicks build on each other instead of on the old address.
  const [shown, setShown] = useOptimistic(current);
  const params = new URLSearchParams(shown);
  const [pending, start] = useTransition();
  const update = (change: (p: URLSearchParams) => void) => {
    const next = new URLSearchParams(params);
    change(next);
    next.delete("page");
    start(() => {
      setShown(next.toString());
      router.push(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
    });
  };
  const toggle = (key: string, value: string) => update((p) => {
    const all = p.getAll(key);
    p.delete(key);
    (all.includes(value) ? all.filter((v) => v !== value) : [...all, value]).forEach((v) => p.append(key, v));
  });
  return { params, pathname, pending, update, toggle };
}

type Facets = { colors: { name: string; hex: string }[]; sizes: string[]; minCents: number; maxCents: number };
type Props = { facets: Facets; categories: { slug: string; name: string }[]; activeCount: number };

export function FilterPanel(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <aside aria-label="Filters" className="hidden lg:block"><Controls {...props} idPrefix="side" /></aside>
      <div className="mb-3 lg:hidden"><Button variant="secondary" onClick={() => setOpen(true)}><SlidersHorizontal size={17} />Filters{props.activeCount > 0 && ` (${props.activeCount})`}</Button></div>
      <Drawer open={open} onClose={() => setOpen(false)} title="Filters" side="left">
        <div className="flex-1 overflow-y-auto p-5"><Controls {...props} idPrefix="drawer" /></div>
        <div className="border-t border-line p-4"><Button size="lg" className="w-full" onClick={() => setOpen(false)}>Show results</Button></div>
      </Drawer>
    </>
  );
}

function Controls({ facets, categories, activeCount, idPrefix }: Props & { idPrefix: string }) {
  const { params, pathname, pending, update, toggle } = useFilterParams();
  const colors = params.getAll("color"), sizes = params.getAll("size");
  const group = "border-b border-line py-6 first:pt-0";
  const legend = "mb-3 font-display text-lg font-semibold";
  return (
    <div className={cx("transition-opacity", pending && "opacity-60")}>
      {categories.length > 0 && (
        <div className={group}>
          <h2 className={legend}>Category</h2>
          <ul className="grid gap-1.5">
            {[{ slug: "", name: "Everything" }, ...categories].map((c) => {
              const active = (params.get("category") ?? "") === c.slug;
              return <li key={c.slug}><button type="button" aria-pressed={active} className="py-0.5 hover:underline aria-pressed:font-bold aria-pressed:text-wine" onClick={() => update((p) => (c.slug ? p.set("category", c.slug) : p.delete("category")))}>{c.name}</button></li>;
            })}
          </ul>
        </div>
      )}
      {facets.colors.length > 0 && (
        <fieldset className={group}>
          <legend className="contents"><span className={cx(legend, "block")}>Colour</span></legend>
          <div className="grid grid-cols-2 gap-y-1">
            {facets.colors.map((c) => (
              <label key={c.name} className="flex cursor-pointer items-center gap-2.5 py-1.5 has-checked:font-bold">
                <input type="checkbox" className="peer sr-only" checked={colors.includes(c.name)} onChange={() => toggle("color", c.name)} />
                <span className="size-6 rounded-full border border-ink/20 ring-offset-2 peer-checked:ring-2 peer-checked:ring-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-wine" style={{ background: c.hex }} />{c.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {facets.sizes.length > 0 && (
        <fieldset className={group}>
          <legend className="contents"><span className={cx(legend, "block")}>Size</span></legend>
          <div className="flex flex-wrap gap-2">
            {facets.sizes.map((s) => (
              <label key={s} className="cursor-pointer rounded-full border border-[#a98f96] px-3.5 py-1.5 text-sm font-medium has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-wine">
                <input type="checkbox" className="sr-only" checked={sizes.includes(s)} onChange={() => toggle("size", s)} />{s}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <form className={group} key={`${params.get("min")}-${params.get("max")}`} onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        update((p) => { for (const k of ["min", "max"]) { const v = String(data.get(k) ?? "").trim(); if (v) p.set(k, v); else p.delete(k); } });
      }}>
        <h2 className={legend}>Price</h2>
        <div className="flex items-center gap-2">
          <input id={`${idPrefix}-min`} name="min" type="number" min={0} inputMode="numeric" aria-label="Lowest price in dollars" placeholder={`$${Math.floor(facets.minCents / 100)}`} defaultValue={params.get("min") ?? ""} className="field px-2" />
          <span aria-hidden>to</span>
          <input id={`${idPrefix}-max`} name="max" type="number" min={0} inputMode="numeric" aria-label="Highest price in dollars" placeholder={`$${Math.ceil(facets.maxCents / 100)}`} defaultValue={params.get("max") ?? ""} className="field px-2" />
          <button type="submit" className="h-11 rounded-md border border-ink px-3 text-sm font-semibold hover:bg-ink hover:text-white">Go</button>
        </div>
      </form>
      <label className="flex cursor-pointer items-center gap-3 py-6 font-medium">
        <input type="checkbox" className="size-5 accent-wine" checked={params.get("stock") === "1"} onChange={() => update((p) => (p.get("stock") ? p.delete("stock") : p.set("stock", "1")))} />In stock only
      </label>
      {activeCount > 0 && <Link href={params.get("q") ? `${pathname}?q=${encodeURIComponent(params.get("q")!)}` : pathname} scroll={false} className="font-semibold underline underline-offset-4">Clear filters</Link>}
    </div>
  );
}

export function SortSelect({ value, options }: { value: string; options: Record<string, string> }) {
  const { update } = useFilterParams();
  return (
    <label className="flex items-center gap-2 text-[15px]">
      <span className="hidden text-soft sm:inline">Sort by</span><span className="sr-only sm:hidden">Sort by</span>
      <select value={value} onChange={(e) => update((p) => p.set("sort", e.target.value))} className="field w-auto pr-2 font-semibold">
        {Object.entries(options).map(([k, name]) => <option key={k} value={k}>{name}</option>)}
      </select>
    </label>
  );
}
