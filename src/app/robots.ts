import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { env } from "@/lib/env";

export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/api", "/cart", "/checkout", "/order", "/wishlist", "/login", "/register", "/forgot-password", "/reset-password"] },
    sitemap: `${env().APP_URL}/sitemap.xml`,
  };
}
