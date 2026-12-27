import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Listing } from "@/components/store/listing";
import { getCategory, parseFilters, type RawParams } from "@/server/catalog";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<RawParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = await getCategory((await params).slug);
  if (!category) return { title: "Category not found" };
  return { title: category.name, description: category.description, alternates: { canonical: `/category/${category.slug}` } };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const category = await getCategory((await params).slug);
  if (!category) notFound();
  return <Listing base={`/category/${category.slug}`} filters={parseFilters(await searchParams, category.slug)} title={category.name} intro={category.description} />;
}
