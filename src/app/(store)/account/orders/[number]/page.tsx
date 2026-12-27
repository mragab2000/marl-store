import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderDetails, orderInclude } from "@/components/store/order-details";
import { db } from "@/lib/db";
import { requireUser } from "@/server/auth";

type Props = { params: Promise<{ number: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { return { title: `Order ${(await params).number}` }; }

export default async function OrderPage({ params }: Props) {
  const user = await requireUser();
  // Filtering by userId means someone else's order number is simply not found.
  const order = await db.order.findFirst({ where: { number: (await params).number, userId: user.id }, include: orderInclude });
  if (!order) notFound();
  return <><Link href="/account" className="text-sm underline underline-offset-4">All orders</Link><h2 className="mt-3 mb-4 text-2xl">Order {order.number}</h2><OrderDetails order={order} /></>;
}
