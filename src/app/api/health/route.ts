import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** For uptime checks: 200 when the app can reach MySQL. */
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok" });
  } catch {
    return Response.json({ status: "database unavailable" }, { status: 503 });
  }
}
