import { databaseUrl } from "./db-url";

/** Where the app is trying to connect. Never includes the user name or password. */
function target(raw: string) {
  try {
    const url = new URL(databaseUrl(raw));
    return {
      host: url.hostname,
      port: url.port || "3306 (default)",
      database: url.pathname.slice(1),
      allowPublicKeyRetrieval: url.searchParams.get("allowPublicKeyRetrieval") ?? "not set",
    };
  } catch {
    return "DATABASE_URL is missing or is not a valid address";
  }
}

/** Removes the user name, password and any connection address from driver text. */
function redact(text: string, raw: string) {
  let secrets: string[] = [];
  try {
    const { username, password } = new URL(raw);
    secrets = [password, decodeURIComponent(password), username, decodeURIComponent(username)];
  } catch { /* not an address, so there is nothing to look for */ }
  let safe = text.replace(/\b(?:mysql|mariadb):\/\/\S+/gi, "[address hidden]");
  for (const secret of secrets) if (secret) safe = safe.replaceAll(secret, "[hidden]");
  return safe.replace(/\s+/g, " ").slice(0, 500);
}

/**
 * Prisma reports every failed connection as "pool failed to retrieve a connection from pool".
 * The driver's real reason is nested in `meta`, so it is picked out here. For server logs only.
 */
export function describeDatabaseError(error: unknown, raw = process.env.DATABASE_URL ?? "") {
  const e = error as { code?: unknown; meta?: { driverAdapterError?: { cause?: { cause?: unknown; originalMessage?: unknown } } } } | null;
  const driver = e?.meta?.driverAdapterError?.cause;
  const reason = driver?.cause ?? driver?.originalMessage ?? (error instanceof Error ? error.name : "unknown");
  return { code: String(e?.code ?? "none"), reason: redact(String(reason), raw), target: target(raw) };
}
