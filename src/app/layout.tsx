import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/toast";
import { env } from "@/lib/env";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const description = "Lamps, vases, tableware and furniture in eight good colours. Free standard shipping over $90.";
  return {
    metadataBase: new URL(env().APP_URL),
    title: { default: "Marl: colourful things for the home", template: "%s | Marl" },
    description,
    openGraph: { siteName: "Marl", type: "website", locale: "en_US", images: [{ url: "/images/og.jpg", width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image" },
  };
}

export const viewport: Viewport = { themeColor: "#6b1228" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Every page is rendered per request, so each one gets its own CSP nonce.
  await connection();
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
