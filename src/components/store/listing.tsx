import Link from "next/link";
import { ButtonLink, EmptyState } from "@/components/ui";
import { pluralize } from "@/lib/format";
import { getUser } from "@/server/auth";
import { getCategories, getWishlistIds, listProducts, SORTS, type Filters } from "@/server/catalog";
import { FilterPanel, SortSelect } from "./filters";
import { ProductGrid } from "./product-card";

function pageHref(base: string, f: Filters, page: number) {
  const q = new URLSearchParams();
  if (f.q) q.set("q", f.q);
  f.colors.forEach((c) => q.append("color", c));
  f.sizes.forEach((s) => q.append("size", s));
  if (f.minCents !== null) q.set("min", String(f.minCents / 100));
  if (f.maxCents !== null) q.set("max", String(f.maxCents / 100));
  if (f.inStock) q.set("stock", "1");
  if (f.sort !== "featured") q.set("sort", f.sort);
  if (page > 1) q.set("page", String(page));
  return q.size ? `${base}?${q}` : base;
}

export async function Listing({ base, filters: f, title, intro }: { base: string; filters: Filters; title: string; intro?: string }) {
  const user = await getUser();
  const [result, categories, savedIds] = await Promise.all([listProducts(f), getCategories(), getWishlistIds(user?.id)]);
  const { products, total, pages, facets } = result;
  const filtered = f.colors.length > 0 || f.sizes.length > 0 || f.minCents !== null || f.maxCents !== null || f.inStock;
  return (
    <div className="wrap pt-10 lg:pt-14">
      <h1 className="text-4xl lg:text-6xl">{title}</h1>
      {intro && <p className="mt-3 max-w-prose text-lg text-soft">{intro}</p>}
      <div className="mt-8 lg:grid lg:grid-cols-[230px_1fr] lg:gap-12">
        <FilterPanel facets={facets} categories={base === "/shop" ? categories.map(({ slug, name }) => ({ slug, name })) : []} activeCount={f.colors.length + f.sizes.length + (f.minCents !== null || f.maxCents !== null ? 1 : 0) + (f.inStock ? 1 : 0)} />
        <div>
          <div className="mb-6 flex h-11 items-center justify-between gap-4">
            <p aria-live="polite" className="text-soft">{pluralize(total, "product")}</p>
            <SortSelect value={f.sort} options={SORTS} />
          </div>
          {products.length === 0 ? (
            <EmptyState title={f.q ? `Nothing matches “${f.q}”` : "Nothing matches those filters"} action={<ButtonLink href={filtered ? pageHref(base, { ...f, colors: [], sizes: [], minCents: null, maxCents: null, inStock: false }, 1) : "/shop"}>{filtered ? "Clear filters" : "Browse everything"}</ButtonLink>}>
              {f.q ? "Check the spelling, or try something broader like “lamp” or “cobalt”." : "Try removing one or two."}
            </EmptyState>
          ) : (
            <div className="[&>div]:lg:grid-cols-3"><ProductGrid products={products} savedIds={savedIds} priority={3} /></div>
          )}
          {pages > 1 && (
            <nav aria-label="Pages" className="mt-14 flex items-center justify-center gap-1">
              {f.page > 1 && <Link rel="prev" className="px-3 py-2 font-semibold hover:underline" href={pageHref(base, f, f.page - 1)}>Previous</Link>}
              {Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - f.page) <= 2).map((n) => (
                <Link key={n} href={pageHref(base, f, n)} aria-label={`Page ${n}`} aria-current={n === f.page ? "page" : undefined} className="grid size-10 place-items-center rounded-full font-semibold hover:bg-mist aria-[current=page]:bg-wine aria-[current=page]:text-white">{n}</Link>
              ))}
              {f.page < pages && <Link rel="next" className="px-3 py-2 font-semibold hover:underline" href={pageHref(base, f, f.page + 1)}>Next</Link>}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
