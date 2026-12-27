import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

const COOKIE = "marl_session";
const SESSION_DAYS = 30;

export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function startSession(userId: string) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await db.session.create({ data: { id: hashToken(token), userId, expiresAt } });
  await db.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: env().APP_URL.startsWith("https://"),
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: hashToken(token) } });
  jar.delete(COOKIE);
}

/** Signed-in user or null. Looked up once per request. */
export const getUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { id: hashToken(token) },
    select: { id: true, expiresAt: true, user: { select: { id: true, name: true, email: true, role: true, isActive: true } } },
  });
  if (!session || session.expiresAt < new Date() || !session.user.isActive) return null;
  const { id, name, email, role } = session.user;
  return { id, name, email, role, sessionId: session.id };
});

export async function requireUser(returnTo = "/account") {
  return (await getUser()) ?? redirect(`/login?next=${encodeURIComponent(returnTo)}`);
}

/** For admin pages. Signed-in customers are sent home rather than told what's here. */
export async function requireAdmin() {
  const user = await getUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "ADMIN") redirect("/");
  return user;
}

/** Only allow redirects to paths on this site. */
export const safeNext = (next: unknown, fallback = "/account") =>
  typeof next === "string" && /^\/(?![/\\])[^\s\\]*$/.test(next) ? next : fallback;

export async function clientIp() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "unknown";
}

/** Counts a hit and returns true while the caller is under the limit. Shared across servers via MySQL. */
export async function underLimit(name: string, id: string, max: number, windowMinutes: number) {
  const key = `${name}:${createHash("sha256").update(id).digest("hex").slice(0, 32)}`;
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowMinutes * 60_000);
  // MySQL applies these assignments left to right, so `count` still sees the old `resetAt`.
  await db.$executeRaw`
    INSERT INTO RateLimit (\`key\`, \`count\`, resetAt) VALUES (${key}, 1, ${resetAt})
    ON DUPLICATE KEY UPDATE
      \`count\` = IF(resetAt < ${now}, 1, \`count\` + 1),
      resetAt = IF(resetAt < ${now}, ${resetAt}, resetAt)`;
  const row = await db.rateLimit.findUnique({ where: { key } });
  return (row?.count ?? 1) <= max;
}
