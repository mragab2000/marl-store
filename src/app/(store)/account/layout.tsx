import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AccountNav } from "@/components/store/account-forms";
import { requireUser } from "@/server/auth";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  return (
    <div className="wrap pt-10 lg:pt-14">
      <h1 className="text-4xl lg:text-6xl">Hello, {user.name.split(" ")[0]}</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[200px_1fr] lg:gap-14"><AccountNav isAdmin={user.role === "ADMIN"} /><div>{children}</div></div>
    </div>
  );
}
