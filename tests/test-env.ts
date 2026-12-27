import "dotenv/config";
import { execSync } from "node:child_process";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { databaseUrl } from "../src/lib/db-url";

export const ACCOUNTS = { admin: "admin@test.example", customer: "customer@test.example", password: "correct horse battery" };
const url = process.env.TEST_DATABASE_URL ?? "";
// These tests erase everything in their database, so refuse to touch one that isn't clearly for testing.
if (!url || !new URL(url).pathname.endsWith("_test")) throw new Error("Set TEST_DATABASE_URL in .env to a database whose name ends in _test.");

export const PORT = 3100;
export const STAND_IN = 4243;
export const env = {
  DATABASE_URL: url, APP_URL: `http://localhost:${PORT}`, STRIPE_SECRET_KEY: "sk_test_standin", STRIPE_WEBHOOK_SECRET: "whsec_localstandin", STRIPE_API_BASE: `http://localhost:${STAND_IN}`, STAND_IN_PORT: String(STAND_IN),
  SMTP_URL: "", EMAIL_LOG: "1", UPLOAD_DIR: "./test-results/uploads", SEED_ADMIN_EMAIL: ACCOUNTS.admin, SEED_ADMIN_PASSWORD: ACCOUNTS.password, SEED_CUSTOMER_EMAIL: ACCOUNTS.customer, SEED_CUSTOMER_PASSWORD: ACCOUNTS.password, SEED_SAMPLE_ORDERS: "true",
};

export const testDb = () => new PrismaClient({ adapter: new PrismaMariaDb(databaseUrl(url)) });

/** Migrates, empties and seeds the test database. */
export async function resetDatabase() {
  const run = (command: string) => execSync(command, { env: { ...process.env, ...env }, stdio: "pipe" });
  run("npx prisma migrate deploy");
  const db = testDb();
  await db.$transaction(async (tx) => {
    const tables = await tx.$queryRaw<{ name: string }[]>`SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name <> '_prisma_migrations'`;
    await tx.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS = 0");
    for (const { name } of tables) await tx.$executeRawUnsafe(`DELETE FROM \`${name}\``);
    await tx.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS = 1");
  });
  await db.$disconnect();
  run("npx tsx prisma/seed.ts");
}
