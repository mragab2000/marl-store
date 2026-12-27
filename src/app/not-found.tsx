import { ButtonLink } from "@/components/ui";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-butter px-6">
      <div className="max-w-md">
        <h1 className="text-5xl">We can’t find that page</h1>
        <p className="mt-4 text-lg">It may have moved, or the product might not be sold any more.</p>
        <div className="mt-8 flex flex-wrap gap-3"><ButtonLink href="/shop">Browse everything</ButtonLink><ButtonLink href="/" variant="secondary">Go to the homepage</ButtonLink></div>
      </div>
    </main>
  );
}
