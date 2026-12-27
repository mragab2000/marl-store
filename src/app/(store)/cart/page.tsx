import type { Metadata } from "next";
import { CartView } from "@/components/store/cart-view";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default function CartPage() {
  return <div className="wrap pt-10 lg:pt-14"><h1 className="mb-6 text-4xl lg:text-6xl">Your bag</h1><CartView /></div>;
}
