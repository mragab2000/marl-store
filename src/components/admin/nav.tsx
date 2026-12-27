"use client";
import { Boxes, ChartColumn, Package, ReceiptText, Store, Tags, TicketPercent, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/server/actions/account";

const LINKS = [
  ["Overview", "/admin", ChartColumn], ["Orders", "/admin/orders", ReceiptText], ["Products", "/admin/products", Package], ["Inventory", "/admin/inventory", Boxes],
  ["Categories", "/admin/categories", Tags], ["Customers", "/admin/customers", Users], ["Promo codes", "/admin/promos", TicketPercent],
] as const;

export function AdminNav({ name, toShip }: { name: string; toShip: number }) {
  const pathname = usePathname();
  return (
    <aside className="border-b border-line bg-mist lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-b-0">
      <div className="flex items-center justify-between px-5 pt-4 lg:block lg:pt-6 lg:pb-5">
        <Link href="/admin" className="font-display text-3xl font-bold tracking-[-0.06em] text-wine">marl <span className="font-sans text-sm font-semibold tracking-normal text-soft">admin</span></Link>
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium hover:underline lg:hidden"><Store size={16} />View store</Link>
      </div>
      <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-3 py-3 lg:flex-1 lg:flex-col lg:py-0">
        {LINKS.map(([label, href, Icon]) => {
          const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined} className="flex items-center gap-2.5 rounded-md px-3 py-2 text-[15px] font-medium whitespace-nowrap hover:bg-white aria-[current=page]:bg-wine aria-[current=page]:text-white">
              <Icon size={18} aria-hidden />{label}
              {href === "/admin/orders" && toShip > 0 && <span className="ml-auto rounded-full bg-butter px-2 text-xs leading-5 font-bold text-ink" title="Orders to ship">{toShip}</span>}
            </Link>
          );
        })}
      </nav>
      <div className="hidden gap-1 border-t border-line p-3 text-[15px] lg:grid">
        <Link href="/" className="flex items-center gap-2.5 rounded-md px-3 py-2 font-medium hover:bg-white"><Store size={18} aria-hidden />View store</Link>
        <form action={logout} className="flex items-center justify-between gap-2 px-3 py-1 text-sm"><span className="truncate text-soft">{name}</span><button type="submit" className="underline underline-offset-4">Sign out</button></form>
      </div>
    </aside>
  );
}
