import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductGrid } from "@/components/store/product-card";
import { ProductView } from "@/components/store/product-view";
import { env } from "@/lib/env";
import { getUser } from "@/server/auth";
import { getProduct, getRelated, getWishlistIds, type RawParams } from "@/server/catalog";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<RawParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  if (!p) return { title: "Product not found" };
  return { title: p.name, description: p.summary, alternates: { canonical: `/product/${p.slug}` }, openGraph: { title: p.name, description: p.summary, images: p.images[0] ? [{ url: p.images[0].url }] : [] } };
}

export default async function ProductPage({ params, searchParams }: Props) {
  const p = await getProduct((await params).slug);
  if (!p || p.variants.length === 0) notFound();
  const user = await getUser();
  const [related, savedIds] = await Promise.all([getRelated(p.id, p.categoryId), getWishlistIds(user?.id)]);
  const wanted = (await searchParams).color;
  const base = env().APP_URL;
  const prices = p.variants.map((v) => v.priceCents);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product", name: p.name, description: p.summary, image: p.images.map((i) => base + i.url), sku: p.variants[0]!.sku, brand: { "@type": "Brand", name: "Marl" },
        offers: { "@type": "AggregateOffer", priceCurrency: "USD", lowPrice: Math.min(...prices) / 100, highPrice: Math.max(...prices) / 100, offerCount: prices.length, availability: `https://schema.org/${p.variants.some((v) => v.stock > 0) ? "InStock" : "OutOfStock"}`, url: `${base}/product/${p.slug}` },
      },
      { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: p.category.name, item: `${base}/category/${p.category.slug}` }, { "@type": "ListItem", position: 2, name: p.name }] },
    ],
  };
  const facts = [["Material", p.material], ["Dimensions", p.dimensions], ["Care", p.care]].filter(([, v]) => v);

  return (
    <div className="wrap pt-5">
      {/* "<" is escaped so product text can never close the script tag. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="mb-5 text-sm"><Link href={`/category/${p.category.slug}`} className="underline underline-offset-4 hover:text-wine">Back to {p.category.name.toLowerCase()}</Link></nav>
      <ProductView
        product={{
          id: p.id, slug: p.slug, name: p.name, summary: p.summary, compareAtCents: p.compareAtCents, basePriceCents: p.priceCents,
          images: p.images.map(({ id, url, alt, color }) => ({ id, url, alt, color })),
          variants: p.variants.map(({ id, sku, size, color, colorHex, priceCents, stock, lowStockAt }) => ({ id, sku, size, color, colorHex, priceCents, stock: Math.min(stock, 50), low: stock > 0 && stock <= lowStockAt })),
        }}
        initialColor={typeof wanted === "string" ? wanted : ""}
        saved={savedIds.includes(p.id)}
      >
        <p className="leading-relaxed whitespace-pre-line">{p.description}</p>
        <dl className="mt-7 divide-y divide-line border-y border-line">
          {facts.map(([k, v]) => <div key={k} className="grid grid-cols-[7.5rem_1fr] gap-4 py-3.5 text-[15px]"><dt className="font-semibold">{k}</dt><dd>{v}</dd></div>)}
          <div className="grid grid-cols-[7.5rem_1fr] gap-4 py-3.5 text-[15px]"><dt className="font-semibold">Delivery</dt><dd>3 to 5 working days, free over $90. <Link href="/help#returns" className="underline underline-offset-4">30-day returns</Link></dd></div>
        </dl>
      </ProductView>
      {related.length > 0 && <section className="pt-20"><h2 className="mb-7 text-3xl">More {p.category.name.toLowerCase()}</h2><ProductGrid products={related} savedIds={savedIds} /></section>}
    </div>
  );
}
