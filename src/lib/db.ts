import "server-only";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";
import { databaseUrl } from "./db-url";
import { env } from "./env";

const store = globalThis as unknown as { prisma?: PrismaClient };

function client() {
  // Kept on globalThis so hot reloads in development don't open new pools.
  return (store.prisma ??= new PrismaClient({ adapter: new PrismaMariaDb(databaseUrl(env().DATABASE_URL)) }));
}

/** Connects on first query rather than at import. */
export const db = new Proxy({} as PrismaClient, {
  get(_, key) {
    const target = client();
    const value = Reflect.get(target, key);
    return typeof value === "function" ? value.bind(target) : value;
  },
});

export type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];
