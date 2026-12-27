import Link from "next/link";
import { logout } from "@/server/actions/account";

export function Footer({ categories, signedIn }: { categories: { slug: string; name: string }[]; signedIn: boolean }) {
  const columns = [
    { title: "Shop", links: [["Everything", "/shop"], ...categories.map((c) => [c.name, `/category/${c.slug}`])] },
    { title: "Help", links: [["Shipping", "/help#shipping"], ["Returns", "/help#returns"], ["Contact", "/help#contact"]] },
    { title: "Account", links: signedIn ? [["Your orders", "/account"], ["Wishlist", "/wishlist"], ["Settings", "/account/settings"]] : [["Sign in", "/login"], ["Create an account", "/register"], ["Wishlist", "/wishlist"]] },
  ];
  return (
    <footer className="mt-24 bg-wine text-white">
      <div className="wrap grid gap-12 py-14 md:grid-cols-[1.4fr_2fr]">
        <div>
          <p className="font-display text-6xl leading-none font-bold tracking-[-0.06em] text-blush">marl</p>
          <p className="mt-4 max-w-xs text-white/85">Everyday things for the home, each made in a few colours we’d actually live with.</p>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {columns.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <h2 className="mb-3 text-lg text-butter">{c.title}</h2>
              <ul className="grid gap-2 text-[15px]">
                {c.links.map(([name, href]) => <li key={href}><Link href={href!} className="hover:underline">{name}</Link></li>)}
                {c.title === "Account" && signedIn && <li><form action={logout}><button type="submit" className="hover:underline">Sign out</button></form></li>}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <div className="wrap flex flex-wrap justify-between gap-x-6 gap-y-2 border-t border-white/20 py-5 text-sm text-white/85">
        <p>© {new Date().getUTCFullYear()} Marl</p>
        <div className="flex gap-6"><Link href="/privacy" className="hover:underline">Privacy</Link><Link href="/terms" className="hover:underline">Terms</Link></div>
      </div>
    </footer>
  );
}
