import type { Metadata } from "next";
import { CheckoutForm } from "@/components/store/checkout-form";
import { db } from "@/lib/db";
import { getUser } from "@/server/auth";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ cancelled?: string }> }) {
  const user = await getUser();
  const addresses = user ? await db.address.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] }) : [];
  return (
    <div className="wrap pt-10 lg:pt-14">
      <h1 className="mb-6 text-4xl lg:text-6xl">Checkout</h1>
      <CheckoutForm
        user={user && { name: user.name, email: user.email }} cancelled={(await searchParams).cancelled === "1"}
        addresses={addresses.map(({ id, fullName, line1, line2, city, region, postalCode, country, phone }) => ({ id, fullName, line1, line2, city, region, postalCode, country, phone }))}
      />
    </div>
  );
}
