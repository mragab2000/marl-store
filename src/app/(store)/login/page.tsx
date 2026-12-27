import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/store/auth-forms";
import { getUser, safeNext } from "@/server/auth";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const { next, reset } = await searchParams;
  const target = safeNext(next, "");
  if (await getUser()) redirect(target || "/account");
  return <LoginForm next={target} notice={reset === "1" ? "Password changed. Sign in with your new one." : undefined} />;
}
