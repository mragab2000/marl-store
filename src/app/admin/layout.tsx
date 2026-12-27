import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminNav } from "@/components/admin/nav";
import { db } from "@/lib/db";
import { requireAdmin } from "@/server/auth";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Marl admin" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  const toShip = await db.order.count({ where: { status: { in: ["PAID", "PROCESSING"] } } });
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[232px_1fr]">
      <AdminNav name={admin.name} toShip={toShip} />
      <main className="min-w-0 px-4 py-6 sm:px-8 lg:py-9"><div className="mx-auto max-w-6xl">{children}</div></main>
    </div>
  );
}
