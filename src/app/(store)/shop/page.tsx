import type { Metadata } from "next";
import { Listing } from "@/components/store/listing";
import { getCategory, parseFilters, type RawParams } from "@/server/catalog";

type Props = { searchParams: Promise<RawParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const f = parseFilters(await searchParams);
  return {
    title: f.q ? `Search: ${f.q}` : "Everything",
    description: "Browse every lamp, vase, plate, cushion and stool we make, by colour, size and price.",
    alternates: { canonical: "/shop" },
    // Filter and search combinations are endless, so keep them out of search engines.
    ...((f.q || f.colors.length || f.sizes.length) && { robots: { index: false, follow: true } }),
  };
}

export default async function ShopPage({ searchParams }: Props) {
  const filters = parseFilters(await searchParams);
  const category = filters.category ? await getCategory(filters.category) : null;
  return <Listing base="/shop" filters={filters} title={filters.q ? `Results for “${filters.q}”` : (category?.name ?? (filters.colors.length === 1 ? filters.colors[0]! : "Everything"))} />;
}
