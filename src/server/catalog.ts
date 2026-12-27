import "server-only";
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

export const PAGE_SIZE = 12;
export const SORTS = { featured: "Featured", newest: "Newest", popular: "Best selling", "price-asc": "Price, low to high", "price-desc": "Price, high to low" } as const;
export type SortKey = keyof typeof SORTS;

export type Filters = {
  q: string; category: string; colors: string[]; sizes: string[];
  minCents: number | null; maxCents: number | null; inStock: boolean; sort: SortKey; page: number;
};
export type RawParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const list = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []).map((s) => s.slice(0, 40)).filter(Boolean).slice(0, 20);
const dollars = (v: string) => {
  const n = Number(v);
  return v.trim() !== "" && Number.isFinite(n) && n >= 0 && n <= 100_000 ? Math.round(n * 100) : null;
};

/** Anything unexpected in the URL falls back to a default rather than causing an error. */
export function parseFilters(params: RawParams, category = first(params.category)): Filters {
  const sort = first(params.sort);
  const page = Math.trunc(Number(first(params.page)));
  return {
    q: first(params.q).trim().slice(0, 80), category: category.slice(0, 120), colors: list(params.color), sizes: list(params.size),
    minCents: dollars(first(params.min)), maxCents: dollars(first(params.max)), inStock: first(params.stock) === "1",
    sort: sort in SORTS ? (sort as SortKey) : "featured", page: page >= 1 && page <= 1000 ? page : 1,
  };
}

// InnoDB skips these words, so requiring them would return nothing.
const STOPWORDS = new Set("a about an are as at be by com de en for from how i in is it la of on or that the this to und was what when where who will with www".split(" "));

/** Turns "Dome lamps!" into "+dome* +lamp*": all words required, prefixes allowed. */
export function booleanQuery(q: string) {
  return (q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w))
    .slice(0, 8)
    .map((w) => `+${w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w}*`)
    .join(" ");
}

function searchWhere(q: string): Prisma.ProductWhereInput {
  if (!q) return {};
  const search = booleanQuery(q);
  if (!search) return { OR: [{ name: { contains: q } }, { keywords: { contains: q } }] };
  return { OR: [{ name: { search }, summary: { search }, description: { search }, keywords: { search } }, { variants: { some: { sku: q } } }] };
}

const cardSelect = {
  id: true, slug: true, name: true, priceCents: true, compareAtCents: true, createdAt: true,
  images: { orderBy: { position: "asc" }, select: { url: true, alt: true, color: true } },
  variants: { where: { isActive: true }, orderBy: { position: "asc" }, select: { color: true, colorHex: true, priceCents: true, stock: true } },
} satisfies Prisma.ProductSelect;
type CardRow = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

export type ProductCardData = {
  id: string; slug: string; name: string; priceCents: number; compareAtCents: number | null; hasRange: boolean; soldOut: boolean; isNew: boolean;
  colors: { name: string; hex: string; image: string | null }[]; image: string | null; hoverImage: string | null; alt: string; colorParam: string;
};

function toCard(p: CardRow, preferred: string[] = []): ProductCardData {
  const colors = [...new Map(p.variants.filter((v) => v.color).map((v) => [v.color, v])).values()].map((v) => ({
    name: v.color, hex: v.colorHex, image: p.images.find((i) => i.color === v.color)?.url ?? null,
  }));
  const chosen = colors.find((c) => preferred.includes(c.name));
  const images = chosen ? p.images.filter((i) => i.color === chosen.name) : p.images;
  const lead = images[0] ?? p.images[0];
  return {
    id: p.id, slug: p.slug, name: p.name, priceCents: p.priceCents, compareAtCents: p.compareAtCents,
    hasRange: p.variants.some((v) => v.priceCents > p.priceCents), soldOut: p.variants.every((v) => v.stock <= 0),
    isNew: Date.now() - p.createdAt.getTime() < 21 * 86_400_000, colors, image: lead?.url ?? null,
    hoverImage: p.images.find((i) => i.color === lead?.color && i.url !== lead?.url)?.url ?? null, alt: lead?.alt || p.name, colorParam: chosen?.name ?? "",
  };
}

const visible = { status: "ACTIVE", category: { isActive: true } } satisfies Prisma.ProductWhereInput;

const ORDER: Record<SortKey, Prisma.ProductOrderByWithRelationInput[]> = {
  featured: [{ isFeatured: "desc" }, { unitsSold: "desc" }, { id: "asc" }],
  newest: [{ createdAt: "desc" }, { id: "asc" }],
  popular: [{ unitsSold: "desc" }, { id: "asc" }],
  "price-asc": [{ priceCents: "asc" }, { id: "asc" }],
  "price-desc": [{ priceCents: "desc" }, { id: "asc" }],
};

export async function listProducts(f: Filters) {
  const variant: Prisma.ProductVariantWhereInput = {
    isActive: true,
    ...(f.colors.length && { color: { in: f.colors } }),
    ...(f.sizes.length && { size: { in: f.sizes } }),
    ...(f.inStock && { stock: { gt: 0 } }),
    ...((f.minCents !== null || f.maxCents !== null) && { priceCents: { ...(f.minCents !== null && { gte: f.minCents }), ...(f.maxCents !== null && { lte: f.maxCents }) } }),
  };
  const scope: Prisma.ProductWhereInput = { status: "ACTIVE", category: { isActive: true, ...(f.category && { slug: f.category }) }, ...searchWhere(f.q) };
  // One variant has to satisfy every filter, so "Cobalt" + "Large" never matches a small cobalt one.
  const where = { ...scope, variants: { some: variant } };
  const [total, rows, options, range] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({ where, orderBy: ORDER[f.sort], skip: (f.page - 1) * PAGE_SIZE, take: PAGE_SIZE, select: cardSelect }),
    db.productVariant.findMany({ where: { isActive: true, product: scope }, distinct: ["color", "size"], select: { color: true, colorHex: true, size: true } }),
    db.productVariant.aggregate({ where: { isActive: true, product: scope }, _min: { priceCents: true }, _max: { priceCents: true } }),
  ]);
  return {
    total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), products: rows.map((r) => toCard(r, f.colors)),
    facets: {
      colors: [...new Map(options.filter((o) => o.color).map((o) => [o.color, o.colorHex])).entries()].map(([name, hex]) => ({ name, hex })).sort((a, b) => a.name.localeCompare(b.name)),
      sizes: [...new Set(options.map((o) => o.size).filter(Boolean))].sort((a, b) => a.localeCompare(b, "en", { numeric: true })),
      minCents: range._min.priceCents ?? 0, maxCents: range._max.priceCents ?? 0,
    },
  };
}

export const getCategories = cache(() =>
  db.category.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, slug: true, name: true, description: true, imageUrl: true } }),
);

export const getCategory = cache((slug: string) => db.category.findFirst({ where: { slug, isActive: true } }));

export const getProduct = cache((slug: string) =>
  db.product.findFirst({
    where: { ...visible, slug },
    include: {
      category: { select: { slug: true, name: true } },
      images: { orderBy: { position: "asc" } },
      variants: { where: { isActive: true }, orderBy: { position: "asc" } },
    },
  }),
);

const cards = async (args: { where?: Prisma.ProductWhereInput; orderBy: Prisma.ProductOrderByWithRelationInput[]; take: number }) =>
  (await db.product.findMany({ ...args, where: { ...visible, variants: { some: { isActive: true } }, ...args.where }, select: cardSelect })).map((r) => toCard(r));

export const getFeatured = (take = 8) => cards({ where: { isFeatured: true }, orderBy: [{ unitsSold: "desc" }], take });
export const getNewest = (take = 4) => cards({ orderBy: [{ createdAt: "desc" }], take });
export const getRelated = (productId: string, categoryId: string) => cards({ where: { categoryId, id: { not: productId } }, orderBy: [{ unitsSold: "desc" }], take: 4 });

export async function getWishlist(userId: string) {
  const rows = await db.wishlistItem.findMany({ where: { userId, product: visible }, orderBy: { createdAt: "desc" }, select: { product: { select: cardSelect } } });
  return rows.map((r) => toCard(r.product));
}
export const getWishlistIds = cache(async (userId: string | undefined): Promise<string[]> => !userId ? [] : (await db.wishlistItem.findMany({ where: { userId }, select: { productId: true } })).map((w) => w.productId));

export const getColors = cache(async () => {
  const rows = await db.productVariant.groupBy({ by: ["color", "colorHex"], where: { isActive: true, color: { not: "" }, product: visible }, _count: { _all: true }, orderBy: { _count: { color: "desc" } }, take: 8 });
  return rows.map((r) => ({ name: r.color, hex: r.colorHex }));
});

export const getBannerPromo = cache(() => {
  const now = new Date();
  return db.promoCode.findFirst({
    where: { isActive: true, showInBanner: true, AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] },
    orderBy: { createdAt: "desc" }, select: { code: true, description: true },
  });
});
