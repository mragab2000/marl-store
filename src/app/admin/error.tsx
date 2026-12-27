"use client";
import { useEffect } from "react";
import { Button } from "@/components/ui";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return <div className="py-16"><h1 className="text-3xl">This page didn’t load</h1><p className="mt-2 mb-5 text-soft">Check the server log for details.{error.digest && ` Reference: ${error.digest}`}</p><Button onClick={reset}>Try again</Button></div>;
}
