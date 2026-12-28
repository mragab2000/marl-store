import { db } from "@/lib/db";
import { describeDatabaseError } from "@/lib/db-diagnostics";

export const dynamic = "force-dynamic";

/** For uptime checks: 200 when the app can reach MySQL. */
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok" });
  } catch (error) {
    // The reason goes to the server log only, never to the visitor.
    console.error("Database check failed", JSON.stringify(describeDatabaseError(error)));
    return Response.json({ status: "database unavailable" }, { status: 503 });
  }
}
