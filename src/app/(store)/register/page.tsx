import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/store/auth-forms";
import { getUser, safeNext } from "@/server/auth";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const target = safeNext((await searchParams).next, "");
  if (await getUser()) redirect(target || "/account");
  return <RegisterForm next={target} />;
}
