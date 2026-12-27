"use client";
import { Heart, Menu, Search, ShoppingBag, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cx } from "@/components/ui";
import { Drawer } from "@/components/ui/drawer";
import { countItems, useCart } from "@/store/cart";

type Props = { categories: { slug: string; name: string }[]; user: { name: string; isAdmin: boolean } | null };
const icon = "relative grid size-11 place-items-center rounded-full hover:bg-mist";

export function Header({ categories, user }: Props) {
  const [menu, setMenu] = useState(false);
  const [searching, setSearching] = useState(false);
  const pathname = usePathname();
  const count = useCart((s) => countItems(s.lines));
  const openBag = useCart((s) => s.setOpen);
  const links = [{ href: "/shop", name: "Everything" }, ...categories.map((c) => ({ href: `/category/${c.slug}`, name: c.name }))];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white">
      <div className="wrap flex h-16 items-center gap-2 lg:h-18">
        <button type="button" className={cx(icon, "-ml-3 lg:hidden")} aria-label="Open menu" onClick={() => setMenu(true)}><Menu size={22} /></button>
        <Link href="/" className="mr-auto font-display text-[2rem] leading-none font-bold tracking-[-0.06em] text-wine lg:mr-8" aria-label="Marl homepage">marl</Link>
        <nav aria-label="Categories" className="mr-auto hidden items-center gap-6 lg:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} aria-current={pathname === l.href ? "page" : undefined} className="border-b-2 border-transparent py-1 text-[15px] font-medium hover:border-blush aria-[current=page]:border-wine">{l.name}</Link>
          ))}
        </nav>
        <button type="button" className={icon} aria-label="Search" aria-expanded={searching} onClick={() => setSearching(!searching)}><Search size={21} /></button>
        <Link href={user?.isAdmin ? "/admin" : user ? "/account" : "/login"} className={icon} aria-label={user?.isAdmin ? "Admin dashboard" : user ? "Your account" : "Sign in"}><UserRound size={21} /></Link>
        <Link href="/wishlist" className={cx(icon, "hidden sm:grid")} aria-label="Wishlist"><Heart size={21} /></Link>
        <button type="button" className={cx(icon, "-mr-2")} aria-label={`Bag, ${count} ${count === 1 ? "item" : "items"}`} onClick={() => openBag(true)}>
          <ShoppingBag size={21} />
          {count > 0 && <span key={count} className="absolute top-1 right-0.5 grid h-[18px] min-w-[18px] animate-pop place-items-center rounded-full bg-wine px-1 text-[11px] font-bold text-white">{count}</span>}
        </button>
      </div>
      {searching && <SearchBar onDone={() => setSearching(false)} />}
      <Drawer open={menu} onClose={() => setMenu(false)} title="Menu" side="left">
        <nav aria-label="Menu" className="flex flex-1 flex-col overflow-y-auto p-5" onClick={() => setMenu(false)}>
          {links.map((l) => <Link key={l.href} href={l.href} className="py-2.5 font-display text-2xl font-semibold">{l.name}</Link>)}
          <div className="mt-6 grid gap-1 border-t border-line pt-5 text-soft">
            <Link href={user ? "/account" : "/login"} className="py-2">{user ? "Your account" : "Sign in"}</Link>
            <Link href="/wishlist" className="py-2">Wishlist</Link>
            <Link href="/help" className="py-2">Shipping and returns</Link>
          </div>
        </nav>
      </Drawer>
    </header>
  );
}

function SearchBar({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  return (
    <form role="search" className="wrap flex animate-fade gap-2 pb-4" onKeyDown={(e) => e.key === "Escape" && onDone()} onSubmit={(e) => {
      e.preventDefault();
      const q = input.current?.value.trim();
      if (!q) return;
      router.push(`/shop?q=${encodeURIComponent(q)}`);
      onDone();
    }}>
      <input ref={input} type="search" name="q" maxLength={80} aria-label="Search products" placeholder="Search lamps, vases, cobalt…" className="field" />
      <button type="submit" className="rounded-md bg-wine px-5 font-semibold text-white hover:bg-wine-deep">Search</button>
    </form>
  );
}
