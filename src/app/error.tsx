"use client";
import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="wrap grid min-h-[60vh] place-items-center py-20">
      <div className="max-w-md">
        <h1 className="text-4xl">This page didn’t load</h1>
        <p className="mt-3 text-soft">Something failed on our side. Your bag is safe.{error.digest && ` Reference: ${error.digest}`}</p>
        <div className="mt-6 flex gap-3"><Button onClick={reset}>Try again</Button><ButtonLink href="/" variant="secondary">Go to the homepage</ButtonLink></div>
      </div>
    </main>
  );
}
